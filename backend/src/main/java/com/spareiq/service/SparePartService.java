package com.spareiq.service;

import com.spareiq.dto.AnalyticsDtos.*;
import com.spareiq.entity.*;
import com.spareiq.entity.enums.CriticalityLevel;
import com.spareiq.exception.BadRequestException;
import com.spareiq.exception.ResourceNotFoundException;
import com.spareiq.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class SparePartService {

    private final SparePartRepository sparePartRepository;
    private final AssetRepository assetRepository;
    private final SupplierRepository supplierRepository;
    private final InventoryTransactionRepository transactionRepository;
    private final MaintenanceWorkOrderRepository workOrderRepository;
    private final ForecastingService forecastingService;

    public SparePartService(
            SparePartRepository sparePartRepository,
            AssetRepository assetRepository,
            SupplierRepository supplierRepository,
            InventoryTransactionRepository transactionRepository,
            MaintenanceWorkOrderRepository workOrderRepository,
            ForecastingService forecastingService
    ) {
        this.sparePartRepository = sparePartRepository;
        this.assetRepository = assetRepository;
        this.supplierRepository = supplierRepository;
        this.transactionRepository = transactionRepository;
        this.workOrderRepository = workOrderRepository;
        this.forecastingService = forecastingService;
    }

    public List<SparePartSummaryDto> listParts(String search, String criticality, String status, String sortBy, String sortDir) {
        List<SparePart> parts = sparePartRepository.findAllWithRelations();
        Map<Long, Double> predictedMap = forecastingService.computeNextMonthDemandMap(parts);

        List<SparePartSummaryDto> dtos = new ArrayList<>(parts.stream()
                .map(p -> toSummaryDto(p, predictedMap.getOrDefault(p.getId(), p.getMonthlyDemand())))
                .filter(dto -> matchesFilters(dto, search, criticality, status))
                .toList());

        Comparator<SparePartSummaryDto> comparator = switch (sortBy != null ? sortBy.toLowerCase() : "partcode") {
            case "demand" -> Comparator.comparingDouble(SparePartSummaryDto::monthlyDemand);
            case "stock" -> Comparator.comparingInt(SparePartSummaryDto::availableStock);
            case "cost" -> Comparator.comparing(SparePartSummaryDto::unitCost);
            case "value" -> Comparator.comparing(SparePartSummaryDto::totalValue);
            default -> Comparator.comparing(SparePartSummaryDto::partCode);
        };
        if ("desc".equalsIgnoreCase(sortDir)) {
            comparator = comparator.reversed();
        }
        dtos.sort(comparator);
        return dtos;
    }

    public SparePartDetailDto getPartDetail(Long id) {
        SparePart part = sparePartRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Spare part not found: " + id));
        PartForecastDto forecast = forecastingService.getPartForecast(id);
        SparePartSummaryDto summary = toSummaryDto(part, forecast.nextMonthPredicted());

        SupplierSummaryDto supplierDto = null;
        if (part.getSupplier() != null) {
            Supplier s = part.getSupplier();
            supplierDto = new SupplierSummaryDto(
                    s.getId(), s.getSupplierCode(), s.getSupplierName(), s.getLocation(),
                    s.getContactName(), s.getContactEmail(), s.getContactPhone(),
                    s.getAvgLeadTimeDays(), s.getOnTimeDeliveryRate(), 0, 0, null,
                    s.getQualityRating(), s.getPaymentTerms(), s.isPreferredSupplier(),
                    0, 0, List.of(part.getPartCode()),
                    s.getOnTimeDeliveryRate() != null ? "Measured" : "Estimated"
            );
        }

        MachineRiskDto assetDto = null;
        if (part.getCompatibleAsset() != null) {
            Asset a = part.getCompatibleAsset();
            boolean shortage = !"LOW".equals(summary.stockoutRisk());
            int score = RiskAnalyticsHelper.computeRuleBasedMachineRiskScore(a, shortage);
            assetDto = new MachineRiskDto(
                    a.getId(), a.getMachineCode(), a.getMachineName(), a.getMachineCategory(),
                    a.getPlantLocation(), a.getManufacturer(), a.getAssetCriticality().name(),
                    a.getFailureHistoryCount(),
                    a.getLastMaintenanceDate() != null ? a.getLastMaintenanceDate().toString() : null,
                    a.getNextPlannedMaintenance() != null ? a.getNextPlannedMaintenance().toString() : null,
                    a.getDowntimeHours(), a.getPrimaryFailureMode(), a.getOperationalStatus().name(),
                    score, "Rule-Based Operational Risk Score",
                    RiskAnalyticsHelper.priorityFromRiskScore(score).name(),
                    List.of(part.getPartCode()), shortage, ""
            );
        }

        List<InventoryTransactionDto> txDtos = transactionRepository.findBySparePartIdOrderByTransactionDateDesc(id)
                .stream()
                .map(t -> new InventoryTransactionDto(
                        t.getId(), t.getTransactionCode(), part.getPartCode(), part.getPartName(),
                        t.getAsset() != null ? t.getAsset().getMachineCode() : null,
                        t.getAsset() != null ? t.getAsset().getMachineName() : null,
                        t.getTransactionType().name(), t.getQuantity(), t.getUnitCost(),
                        t.getTransactionDate().toString(), t.getReferenceNo(), t.getNotes()
                ))
                .toList();

        List<WorkOrderDto> woDtos = workOrderRepository.findBySparePartIdOrderByScheduledDateDesc(id)
                .stream()
                .map(w -> {
                    int avail = part.getAvailableStock();
                    int req = w.getRequiredPartQty() != null ? w.getRequiredPartQty() : 1;
                    return new WorkOrderDto(
                            w.getId(), w.getWorkOrderCode(),
                            w.getAsset().getId(), w.getAsset().getMachineCode(), w.getAsset().getMachineName(),
                            w.getAsset().getMachineCategory(), w.getAsset().getAssetCriticality().name(),
                            part.getId(), part.getPartCode(), part.getPartName(),
                            req, avail, avail >= req,
                            w.getTitle(), w.getDescription(), w.getFailureMode(), w.getMaintenanceType(),
                            w.getPriority().name(), w.getStatus().name(),
                            w.getScheduledDate().toString(),
                            w.getCompletedDate() != null ? w.getCompletedDate().toString() : null,
                            w.getDowntimeHours(), w.getEstimatedCost(), w.getActualCost(), w.getAssignedTechnician()
                    );
                })
                .toList();

        return new SparePartDetailDto(summary, supplierDto, assetDto, txDtos, woDtos, forecast);
    }

    @Transactional
    public SparePartSummaryDto createPart(SparePartRequest req) {
        if (sparePartRepository.findByPartCode(req.partCode()).isPresent()) {
            throw new BadRequestException("Part code already exists: " + req.partCode());
        }
        SparePart part = new SparePart();
        applyRequest(part, req);
        part = sparePartRepository.save(part);
        return toSummaryDto(part, part.getMonthlyDemand());
    }

    @Transactional
    public SparePartSummaryDto updatePart(Long id, SparePartRequest req) {
        SparePart part = sparePartRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Spare part not found: " + id));
        applyRequest(part, req);
        part = sparePartRepository.save(part);
        double predicted = forecastingService.getPartForecast(id).nextMonthPredicted();
        return toSummaryDto(part, predicted);
    }

    @Transactional
    public void deletePart(Long id) {
        SparePart part = sparePartRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Spare part not found: " + id));
        sparePartRepository.delete(part);
    }

    public List<Asset> listAssets() {
        return assetRepository.findAll();
    }

    public List<Supplier> listRawSuppliers() {
        return supplierRepository.findAll();
    }

    private void applyRequest(SparePart part, SparePartRequest req) {
        part.setPartCode(req.partCode().trim());
        part.setPartNumber(req.partNumber().trim());
        part.setPartName(req.partName().trim());
        part.setCategory(req.category().trim());
        part.setManufacturer(req.manufacturer() != null ? req.manufacturer().trim() : "OEM");
        if (req.compatibleAssetId() != null) {
            Asset asset = assetRepository.findById(req.compatibleAssetId())
                    .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + req.compatibleAssetId()));
            part.setCompatibleAsset(asset);
            part.setCompatibleMachineNames(asset.getMachineName());
        } else {
            part.setCompatibleAsset(null);
            part.setCompatibleMachineNames("");
        }
        if (req.supplierId() != null) {
            Supplier sup = supplierRepository.findById(req.supplierId())
                    .orElseThrow(() -> new ResourceNotFoundException("Supplier not found: " + req.supplierId()));
            part.setSupplier(sup);
        } else {
            part.setSupplier(null);
        }
        part.setCurrentStock(req.currentStock() != null ? req.currentStock() : 0);
        part.setReservedStock(req.reservedStock() != null ? req.reservedStock() : 0);
        part.setMinimumStock(req.minimumStock() != null ? req.minimumStock() : 5);
        part.setSafetyStock(req.safetyStock() != null ? req.safetyStock() : 3);
        part.setUnitCost(req.unitCost() != null ? req.unitCost() : BigDecimal.ZERO);
        part.setMonthlyDemand(req.monthlyDemand() != null ? req.monthlyDemand() : 0.0);
        part.setLeadTimeDays(req.leadTimeDays() != null ? req.leadTimeDays() : 10);
        if (req.criticality() != null && !req.criticality().isBlank()) {
            part.setCriticality(CriticalityLevel.valueOf(req.criticality().trim().toUpperCase()));
        }
        part.setStorageLocation(req.storageLocation());
        part.setUnitOfMeasure(req.unitOfMeasure() != null ? req.unitOfMeasure() : "PCS");
        part.setUpdatedAt(LocalDateTime.now());
    }

    public SparePartSummaryDto toSummaryDto(SparePart p, double predictedDemand) {
        double effectiveDemand = Math.max(p.getMonthlyDemand() != null ? p.getMonthlyDemand() : 0.0, predictedDemand);
        int reorderPoint = RiskAnalyticsHelper.computeReorderPoint(p, effectiveDemand);
        String risk = RiskAnalyticsHelper.computeStockoutRisk(p, effectiveDemand).name();
        String status = RiskAnalyticsHelper.computeInventoryStatus(p, effectiveDemand);
        return new SparePartSummaryDto(
                p.getId(),
                p.getPartCode(),
                p.getPartNumber(),
                p.getPartName(),
                p.getCategory(),
                p.getManufacturer(),
                p.getCompatibleAsset() != null ? p.getCompatibleAsset().getId() : null,
                p.getCompatibleAsset() != null ? p.getCompatibleAsset().getMachineCode() : null,
                p.getCompatibleMachineNames(),
                p.getSupplier() != null ? p.getSupplier().getId() : null,
                p.getSupplier() != null ? p.getSupplier().getSupplierCode() : null,
                p.getSupplier() != null ? p.getSupplier().getSupplierName() : null,
                p.getCurrentStock(),
                p.getReservedStock(),
                p.getAvailableStock(),
                p.getMinimumStock(),
                p.getSafetyStock(),
                reorderPoint,
                p.getUnitCost(),
                RiskAnalyticsHelper.computeTotalValue(p),
                p.getMonthlyDemand(),
                p.getLeadTimeDays(),
                p.getCriticality().name(),
                risk,
                status,
                p.getStorageLocation(),
                p.getUnitOfMeasure(),
                p.getLastConsumptionDate() != null ? p.getLastConsumptionDate().toString() : null
        );
    }

    private boolean matchesFilters(SparePartSummaryDto dto, String search, String criticality, String status) {
        if (search != null && !search.isBlank()) {
            String q = search.trim().toLowerCase();
            boolean hit = dto.partCode().toLowerCase().contains(q)
                    || dto.partNumber().toLowerCase().contains(q)
                    || dto.partName().toLowerCase().contains(q)
                    || dto.category().toLowerCase().contains(q)
                    || dto.manufacturer().toLowerCase().contains(q);
            if (!hit) return false;
        }
        if (criticality != null && !criticality.isBlank() && !"ALL".equalsIgnoreCase(criticality)) {
            if (!dto.criticality().equalsIgnoreCase(criticality.trim())) return false;
        }
        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
            if (!dto.status().equalsIgnoreCase(status.trim())) return false;
        }
        return true;
    }
}
