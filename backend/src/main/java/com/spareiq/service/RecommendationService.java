package com.spareiq.service;

import com.spareiq.dto.AnalyticsDtos.*;
import com.spareiq.entity.AiRecommendation;
import com.spareiq.entity.Asset;
import com.spareiq.entity.SparePart;
import com.spareiq.entity.Supplier;
import com.spareiq.entity.enums.RecommendationCategory;
import com.spareiq.entity.enums.RecommendationStatus;
import com.spareiq.entity.enums.RiskLevel;
import com.spareiq.exception.ResourceNotFoundException;
import com.spareiq.repository.AiRecommendationRepository;
import com.spareiq.repository.AssetRepository;
import com.spareiq.repository.SparePartRepository;
import com.spareiq.repository.SupplierRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class RecommendationService {

    private final AiRecommendationRepository recommendationRepository;
    private final SparePartRepository sparePartRepository;
    private final AssetRepository assetRepository;
    private final SupplierRepository supplierRepository;
    private final ShortageService shortageService;
    private final OverstockService overstockService;
    private final MaintenanceService maintenanceService;
    private final SupplierService supplierService;

    public RecommendationService(
            AiRecommendationRepository recommendationRepository,
            SparePartRepository sparePartRepository,
            AssetRepository assetRepository,
            SupplierRepository supplierRepository,
            ShortageService shortageService,
            OverstockService overstockService,
            MaintenanceService maintenanceService,
            SupplierService supplierService
    ) {
        this.recommendationRepository = recommendationRepository;
        this.sparePartRepository = sparePartRepository;
        this.assetRepository = assetRepository;
        this.supplierRepository = supplierRepository;
        this.shortageService = shortageService;
        this.overstockService = overstockService;
        this.maintenanceService = maintenanceService;
        this.supplierService = supplierService;
    }

    @Transactional
    public List<AiRecommendationDto> getRecommendations(boolean forceRegenerate) {
        if (forceRegenerate || recommendationRepository.count() == 0) {
            regenerateRecommendations();
        }
        return recommendationRepository.findAllWithRelations().stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional
    public AiRecommendationDto updateStatus(Long id, String status) {
        AiRecommendation rec = recommendationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Recommendation not found: " + id));
        rec.setStatus(RecommendationStatus.valueOf(status.trim().toUpperCase()));
        rec = recommendationRepository.save(rec);
        return toDto(rec);
    }

    @Transactional
    public void regenerateRecommendations() {
        recommendationRepository.deleteAllInBatch();

        Map<String, SparePart> partsByCode = new HashMap<>();
        sparePartRepository.findAll().forEach(p -> partsByCode.put(p.getPartCode(), p));
        Map<String, Asset> assetsByCode = new HashMap<>();
        assetRepository.findAll().forEach(a -> assetsByCode.put(a.getMachineCode(), a));
        Map<String, Supplier> suppliersByCode = new HashMap<>();
        supplierRepository.findAll().forEach(s -> suppliersByCode.put(s.getSupplierCode(), s));

        List<AiRecommendation> generated = new ArrayList<>();
        int seq = 1;

        // 1. Critical Shortages & Safety Stock Optimization
        ShortageSummaryDto shortages = shortageService.getShortageSummary("ALL");
        for (ShortageItemDto s : shortages.items()) {
            if ("CRITICAL".equals(s.stockoutRisk()) || "HIGH".equals(s.stockoutRisk())) {
                SparePart part = partsByCode.get(s.partCode());
                generated.add(build(
                        "REC-" + String.format("%03d", seq++),
                        RecommendationCategory.SHORTAGE,
                        RiskLevel.valueOf(s.stockoutRisk()),
                        "Stockout Risk for " + s.partName() + " (" + s.partCode() + ")",
                        String.format("Available: %d units | Reserved: %d | Predicted Demand: %.1f/mo | Lead Time: %d days | Days of Supply: %.1f | Open PO: %s",
                                s.availableStock(), s.reservedStock(), s.predictedMonthlyDemand(), s.leadTimeDays(), s.daysOfSupply(), s.openPoStatus()),
                        String.format("Issue urgent purchase order for %d units (est. $%,.2f) from %s.",
                                s.recommendedReorderQty(), s.estimatedReorderCost(), s.supplierName()),
                        String.format("Available stock covers only %.1f days while supplier replenishment takes %d days, risking downtime on %s.",
                                s.daysOfSupply(), s.leadTimeDays(), s.compatibleMachine()),
                        part, part != null ? part.getCompatibleAsset() : null, part != null ? part.getSupplier() : null
                ));

                if (s.safetyStock() < Math.ceil((s.predictedMonthlyDemand() / 30.0) * s.leadTimeDays() * 0.5)) {
                    int suggestedSafety = (int) Math.ceil((s.predictedMonthlyDemand() / 30.0) * s.leadTimeDays() * 0.6);
                    generated.add(build(
                            "REC-" + String.format("%03d", seq++),
                            RecommendationCategory.SAFETY_STOCK,
                            RiskLevel.MEDIUM,
                            "Under-buffered Safety Stock on " + s.partCode(),
                            String.format("Current Safety Stock: %d | Lead Time: %d days | Predicted Monthly Demand: %.1f",
                                    s.safetyStock(), s.leadTimeDays(), s.predictedMonthlyDemand()),
                            String.format("Increase safety stock threshold from %d to %d units.", s.safetyStock(), suggestedSafety),
                            "Current safety stock is below 50% of lead-time demand, leaving minimal buffer against supplier variability.",
                            part, null, null
                    ));
                }
            }
        }

        // 2. Overstock & Dead Stock
        OverstockSummaryDto overstock = overstockService.getOverstockSummary();
        for (OverstockItemDto o : overstock.items().stream().limit(5).toList()) {
            SparePart part = partsByCode.get(o.partCode());
            generated.add(build(
                    "REC-" + String.format("%03d", seq++),
                    RecommendationCategory.OVERSTOCK,
                    "NON_MOVING_DEAD_STOCK".equals(o.classification()) ? RiskLevel.HIGH : RiskLevel.MEDIUM,
                    o.classification().replace("_", " ") + ": " + o.partName() + " (" + o.partCode() + ")",
                    String.format("Available: %d units | Avg Monthly Demand: %.1f | Excess Qty: %d | Excess Value: $%,.2f | Turnover: %.2fx/yr",
                            o.availableStock(), o.avgMonthlyConsumption(), o.excessQuantity(), o.excessInventoryValue(), o.annualizedTurnover()),
                    String.format("Freeze new POs for %s and reallocate %d excess units to unlock $%,.2f/yr carrying savings.",
                            o.partCode(), o.excessQuantity(), o.estimatedAnnualSavings()),
                    "Available inventory exceeds 2.5 months of demand plus safety stock or has zero recent movement.",
                    part, null, null
            ));
        }

        // 3. Maintenance & High-Risk Machines
        MaintenanceSummaryDto maintenance = maintenanceService.getMaintenanceSummary();
        for (MachineRiskDto m : maintenance.machinePriorities().stream().filter(x -> x.ruleBasedRiskScore() >= 55).limit(5).toList()) {
            Asset asset = assetsByCode.get(m.machineCode());
            generated.add(build(
                    "REC-" + String.format("%03d", seq++),
                    RecommendationCategory.MAINTENANCE,
                    m.ruleBasedRiskScore() >= 75 ? RiskLevel.CRITICAL : RiskLevel.HIGH,
                    "High Operational Risk on " + m.machineName() + " (" + m.machineCode() + ")",
                    String.format("Rule-Based Risk Score: %d/100 | Criticality: %s | Failures: %d | Downtime: %.1f hrs | Next PM: %s | Part Shortage: %s",
                            m.ruleBasedRiskScore(), m.assetCriticality(), m.failureHistoryCount(), m.downtimeHours(),
                            m.nextPlannedMaintenance(), m.hasPartShortage() ? "YES" : "NO"),
                    m.recommendation(),
                    "Combined asset criticality, failure/downtime history, maintenance schedule proximity, and spare part availability indicate elevated operational risk.",
                    null, asset, null
            ));
        }

        // 4. Long Lead-Time & Delayed Suppliers
        SupplierPerformanceSummaryDto suppliers = supplierService.getSupplierPerformance();
        for (SupplierSummaryDto sup : suppliers.suppliers()) {
            if (sup.delayedPoCount() > 0 || sup.estimatedLeadTimeDays() >= 18) {
                Supplier supplier = suppliersByCode.get(sup.supplierCode());
                generated.add(build(
                        "REC-" + String.format("%03d", seq++),
                        RecommendationCategory.SUPPLIER,
                        sup.delayedPoCount() >= 2 ? RiskLevel.HIGH : RiskLevel.MEDIUM,
                        "Supplier Lead-Time & Delivery Exposure: " + sup.supplierName(),
                        String.format("Estimated Lead Time: %d days | Recorded On-Time Rate: %s | Delayed POs: %d/%d | Critical Parts Impacted: %d",
                                sup.estimatedLeadTimeDays(),
                                sup.recordedOnTimeDeliveryRate() != null ? sup.recordedOnTimeDeliveryRate() + "%" : "N/A",
                                sup.delayedPoCount(), sup.totalRecordedPos(), sup.criticalPartsImpacted()),
                        "Qualify an alternate regional supplier for critical parts (" + String.join(", ", sup.suppliedPartCodes()) + ") and renegotiate SLA lead times.",
                        "Long catalog lead times combined with recorded PO delivery delays expose critical production assets to stockout waits.",
                        null, null, supplier
                ));
            }
        }

        recommendationRepository.saveAll(generated);
    }

    private AiRecommendation build(
            String code, RecommendationCategory cat, RiskLevel risk,
            String problem, String supporting, String action, String reason,
            SparePart part, Asset asset, Supplier supplier
    ) {
        AiRecommendation r = new AiRecommendation();
        r.setRecommendationCode(code);
        r.setCategory(cat);
        r.setRiskLevel(risk);
        r.setProblemDetected(problem);
        r.setSupportingData(supporting);
        r.setRecommendedAction(action);
        r.setReason(reason);
        r.setSparePart(part);
        r.setAsset(asset);
        r.setSupplier(supplier);
        r.setStatus(RecommendationStatus.ACTIVE);
        r.setCreatedAt(LocalDateTime.now());
        return r;
    }

    private AiRecommendationDto toDto(AiRecommendation r) {
        String related = r.getSparePart() != null ? r.getSparePart().getPartCode()
                : (r.getAsset() != null ? r.getAsset().getMachineCode()
                : (r.getSupplier() != null ? r.getSupplier().getSupplierCode() : ""));
        return new AiRecommendationDto(
                r.getId(), r.getRecommendationCode(), r.getCategory().name(), r.getRiskLevel().name(),
                r.getProblemDetected(), r.getSupportingData(), r.getRecommendedAction(),
                r.getReason(), related, r.getStatus().name(), r.getCreatedAt().toString()
        );
    }
}
