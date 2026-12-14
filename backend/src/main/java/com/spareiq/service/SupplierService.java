package com.spareiq.service;

import com.spareiq.dto.AnalyticsDtos.*;
import com.spareiq.entity.PurchaseOrder;
import com.spareiq.entity.PurchaseOrderItem;
import com.spareiq.entity.SparePart;
import com.spareiq.entity.Supplier;
import com.spareiq.entity.enums.PurchaseOrderStatus;
import com.spareiq.entity.enums.RiskLevel;
import com.spareiq.repository.PurchaseOrderRepository;
import com.spareiq.repository.SparePartRepository;
import com.spareiq.repository.SupplierRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class SupplierService {

    private final SupplierRepository supplierRepository;
    private final SparePartRepository sparePartRepository;
    private final PurchaseOrderRepository purchaseOrderRepository;
    private final ForecastingService forecastingService;

    public SupplierService(
            SupplierRepository supplierRepository,
            SparePartRepository sparePartRepository,
            PurchaseOrderRepository purchaseOrderRepository,
            ForecastingService forecastingService
    ) {
        this.supplierRepository = supplierRepository;
        this.sparePartRepository = sparePartRepository;
        this.purchaseOrderRepository = purchaseOrderRepository;
        this.forecastingService = forecastingService;
    }

    public SupplierPerformanceSummaryDto getSupplierPerformance() {
        List<Supplier> suppliers = supplierRepository.findAll();
        List<SparePart> parts = sparePartRepository.findAllWithRelations();
        List<PurchaseOrder> allPos = purchaseOrderRepository.findAllWithRelations();
        Map<Long, Double> predictedMap = forecastingService.computeNextMonthDemandMap(parts);

        Map<Long, List<SparePart>> partsBySupplier = parts.stream()
                .filter(p -> p.getSupplier() != null)
                .collect(Collectors.groupingBy(p -> p.getSupplier().getId()));

        Map<Long, List<PurchaseOrder>> posBySupplier = allPos.stream()
                .collect(Collectors.groupingBy(po -> po.getSupplier().getId()));

        List<SupplierSummaryDto> supplierDtos = new ArrayList<>();
        List<PurchaseOrderDto> delayedPoDtos = new ArrayList<>();
        long delayedSuppliersCount = 0;

        for (Supplier s : suppliers) {
            List<SparePart> supParts = partsBySupplier.getOrDefault(s.getId(), List.of());
            long criticalImpacted = supParts.stream()
                    .filter(p -> {
                        RiskLevel risk = RiskAnalyticsHelper.computeStockoutRisk(p, predictedMap.getOrDefault(p.getId(), p.getMonthlyDemand()));
                        return risk == RiskLevel.CRITICAL || risk == RiskLevel.HIGH;
                    })
                    .count();

            List<PurchaseOrder> supPos = posBySupplier.getOrDefault(s.getId(), List.of());
            List<PurchaseOrder> evaluated = supPos.stream()
                    .filter(po -> po.getPromisedDeliveryDate() != null &&
                            (po.getActualDeliveryDate() != null || po.getStatus() == PurchaseOrderStatus.DELAYED || po.getStatus() == PurchaseOrderStatus.DELIVERED))
                    .toList();

            long delayedCount = 0;
            List<Long> delayDaysList = new ArrayList<>();
            for (PurchaseOrder po : evaluated) {
                boolean isDelayed = false;
                long dDays = 0;
                if (po.getActualDeliveryDate() != null && po.getActualDeliveryDate().isAfter(po.getPromisedDeliveryDate())) {
                    isDelayed = true;
                    dDays = ChronoUnit.DAYS.between(po.getPromisedDeliveryDate(), po.getActualDeliveryDate());
                } else if (po.getActualDeliveryDate() == null && (po.getStatus() == PurchaseOrderStatus.DELAYED || LocalDate.now().isAfter(po.getPromisedDeliveryDate()))) {
                    isDelayed = true;
                    dDays = Math.max(1, ChronoUnit.DAYS.between(po.getPromisedDeliveryDate(), LocalDate.now()));
                }
                if (isDelayed) {
                    delayedCount++;
                    delayDaysList.add(dDays);
                    for (PurchaseOrderItem item : po.getItems()) {
                        delayedPoDtos.add(ShortageService.toPoDto(po, item));
                    }
                }
            }

            Double recordedOnTimeRate = evaluated.isEmpty()
                    ? s.getOnTimeDeliveryRate()
                    : Math.round(((evaluated.size() - delayedCount) * 1000.0) / evaluated.size()) / 10.0;
            Double avgDelayDays = delayDaysList.isEmpty()
                    ? null
                    : Math.round(delayDaysList.stream().mapToLong(Long::longValue).average().orElse(0) * 10.0) / 10.0;

            if (delayedCount > 0 || (recordedOnTimeRate != null && recordedOnTimeRate < 80.0)) {
                delayedSuppliersCount++;
            }

            String perfLabel;
            if (evaluated.isEmpty()) {
                perfLabel = "NO_RECORDED_POS";
            } else if (recordedOnTimeRate >= 90.0) {
                perfLabel = "RELIABLE";
            } else if (recordedOnTimeRate >= 70.0) {
                perfLabel = "MODERATE_DELAYS";
            } else {
                perfLabel = "HIGH_DELAY_RISK";
            }

            supplierDtos.add(new SupplierSummaryDto(
                    s.getId(), s.getSupplierCode(), s.getSupplierName(), s.getLocation(),
                    s.getContactName(), s.getContactEmail(), s.getContactPhone(),
                    s.getAvgLeadTimeDays(), recordedOnTimeRate,
                    evaluated.size(), delayedCount, avgDelayDays,
                    s.getQualityRating(), s.getPaymentTerms(), s.isPreferredSupplier(),
                    supParts.size(), criticalImpacted,
                    supParts.stream().map(SparePart::getPartCode).toList(),
                    perfLabel
            ));
        }

        supplierDtos.sort(Comparator.comparing(SupplierSummaryDto::estimatedLeadTimeDays).reversed());

        double avgEstLead = suppliers.isEmpty() ? 0.0
                : Math.round(suppliers.stream().mapToInt(Supplier::getAvgLeadTimeDays).average().orElse(0) * 10.0) / 10.0;
        List<Double> rates = supplierDtos.stream().map(SupplierSummaryDto::recordedOnTimeDeliveryRate).filter(Objects::nonNull).toList();
        Double avgOnTime = rates.isEmpty() ? null
                : Math.round(rates.stream().mapToDouble(Double::doubleValue).average().orElse(0) * 10.0) / 10.0;

        // Build alternative supplier map by part category
        Map<String, List<String>> altByCategory = new LinkedHashMap<>();
        for (SparePart p : parts) {
            if (p.getSupplier() != null) {
                altByCategory.computeIfAbsent(p.getCategory(), k -> new ArrayList<>());
                String entry = p.getSupplier().getSupplierName() + " (" + p.getSupplier().getAvgLeadTimeDays() + "d)";
                if (!altByCategory.get(p.getCategory()).contains(entry)) {
                    altByCategory.get(p.getCategory()).add(entry);
                }
            }
        }

        String basisNote = "Estimated Lead Time reflects catalog/contract lead time in days. Recorded On-Time Delivery Rate and Delays are computed strictly from Purchase Orders with promised and actual delivery dates.";
        return new SupplierPerformanceSummaryDto(
                suppliers.size(), delayedSuppliersCount, avgEstLead, avgOnTime,
                basisNote, supplierDtos, delayedPoDtos, altByCategory
        );
    }
}
