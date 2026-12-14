package com.spareiq.service;

import com.spareiq.dto.AnalyticsDtos.*;
import com.spareiq.entity.DemandHistory;
import com.spareiq.entity.SparePart;
import com.spareiq.entity.enums.CriticalityLevel;
import com.spareiq.entity.enums.DemandGranularity;
import com.spareiq.repository.DemandHistoryRepository;
import com.spareiq.repository.SparePartRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class DashboardService {

    private final SparePartRepository sparePartRepository;
    private final DemandHistoryRepository demandHistoryRepository;
    private final ForecastingService forecastingService;
    private final ShortageService shortageService;
    private final OverstockService overstockService;
    private final MaintenanceService maintenanceService;
    private final SupplierService supplierService;

    public DashboardService(
            SparePartRepository sparePartRepository,
            DemandHistoryRepository demandHistoryRepository,
            ForecastingService forecastingService,
            ShortageService shortageService,
            OverstockService overstockService,
            MaintenanceService maintenanceService,
            SupplierService supplierService
    ) {
        this.sparePartRepository = sparePartRepository;
        this.demandHistoryRepository = demandHistoryRepository;
        this.forecastingService = forecastingService;
        this.shortageService = shortageService;
        this.overstockService = overstockService;
        this.maintenanceService = maintenanceService;
        this.supplierService = supplierService;
    }

    public DashboardSummaryDto getDashboardSummary() {
        List<SparePart> parts = sparePartRepository.findAllWithRelations();
        ShortageSummaryDto shortages = shortageService.getShortageSummary("ALL");
        OverstockSummaryDto overstock = overstockService.getOverstockSummary();
        MaintenanceSummaryDto maintenance = maintenanceService.getMaintenanceSummary();
        SupplierPerformanceSummaryDto suppliers = supplierService.getSupplierPerformance();
        ForecastSummaryDto forecast = forecastingService.getForecastSummary();

        long totalParts = parts.size();
        BigDecimal totalValue = parts.stream()
                .map(RiskAnalyticsHelper::computeTotalValue)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        long availableUnits = parts.stream().mapToLong(SparePart::getAvailableStock).sum();
        long reservedUnits = parts.stream().mapToLong(p -> p.getReservedStock() != null ? p.getReservedStock() : 0).sum();
        long lowStockItems = shortages.criticalCount() + shortages.highCount();
        long criticalShortages = shortages.criticalCount();
        long overstockedItems = overstock.items().size();

        // Chart 1: Spare Parts Inventory Distribution (by status)
        Map<String, Long> statusBuckets = new LinkedHashMap<>();
        statusBuckets.put("HEALTHY", 0L);
        statusBuckets.put("LOW_STOCK", 0L);
        statusBuckets.put("CRITICAL", 0L);
        statusBuckets.put("OVERSTOCKED", 0L);
        statusBuckets.put("OUT_OF_STOCK", 0L);
        Map<Long, Double> predMap = forecastingService.computeNextMonthDemandMap(parts);
        for (SparePart p : parts) {
            String st = RiskAnalyticsHelper.computeInventoryStatus(p, predMap.getOrDefault(p.getId(), p.getMonthlyDemand()));
            statusBuckets.merge(st, 1L, Long::sum);
        }
        List<Map<String, Object>> inventoryDistribution = statusBuckets.entrySet().stream()
                .map(e -> mapOf("status", e.getKey(), "count", e.getValue()))
                .toList();

        // Chart 2: Monthly Spare Parts Consumption
        DateTimeFormatter ymFmt = DateTimeFormatter.ofPattern("yyyy-MM");
        Map<String, Double> monthlyTotals = new TreeMap<>();
        for (DemandHistory dh : demandHistoryRepository.findAllWithRelationsOrderByPeriodDateAsc()) {
            if (dh.getGranularity() == DemandGranularity.MONTHLY) {
                monthlyTotals.merge(dh.getPeriodDate().format(ymFmt), dh.getActualQuantity(), Double::sum);
            }
        }
        List<Map<String, Object>> monthlyConsumption = monthlyTotals.entrySet().stream()
                .map(e -> mapOf("month", e.getKey(), "consumption", Math.round(e.getValue() * 10.0) / 10.0))
                .toList();

        // Chart 4: Inventory Value by Category
        Map<String, BigDecimal> valByCat = new LinkedHashMap<>();
        for (SparePart p : parts) {
            valByCat.merge(p.getCategory(), RiskAnalyticsHelper.computeTotalValue(p), BigDecimal::add);
        }
        List<Map<String, Object>> inventoryValueByCategory = valByCat.entrySet().stream()
                .map(e -> mapOf("category", e.getKey(), "value", e.getValue()))
                .sorted((a, b) -> ((BigDecimal) b.get("value")).compareTo((BigDecimal) a.get("value")))
                .toList();

        // Chart 5: Criticality Distribution
        Map<CriticalityLevel, Long> critCounts = parts.stream()
                .collect(Collectors.groupingBy(SparePart::getCriticality, Collectors.counting()));
        List<Map<String, Object>> criticalityDistribution = Arrays.stream(CriticalityLevel.values())
                .map(c -> mapOf("criticality", c.name(), "count", critCounts.getOrDefault(c, 0L)))
                .toList();

        // Chart 6: Supplier Delivery Performance
        List<Map<String, Object>> supplierDeliveryPerformance = suppliers.suppliers().stream()
                .map(s -> mapOf(
                        "supplier", s.supplierName(),
                        "onTimeRate", s.recordedOnTimeDeliveryRate() != null ? s.recordedOnTimeDeliveryRate() : 0.0,
                        "leadTimeDays", s.estimatedLeadTimeDays()
                ))
                .toList();

        // Smart Alerts
        List<DashboardAlertDto> alerts = buildSmartAlerts(shortages, overstock, maintenance, suppliers);

        return new DashboardSummaryDto(
                totalParts,
                totalValue,
                availableUnits,
                reservedUnits,
                lowStockItems,
                criticalShortages,
                overstockedItems,
                maintenance.activeWorkOrders(),
                maintenance.highRiskMachinesCount(),
                suppliers.delayedSuppliersCount(),
                alerts,
                inventoryDistribution,
                monthlyConsumption,
                forecast.aggregateMonthlySeries(),
                inventoryValueByCategory,
                criticalityDistribution,
                supplierDeliveryPerformance,
                maintenance.priorityDistribution(),
                maintenance.monthlyMaintenanceCosts()
        );
    }

    public List<DashboardAlertDto> getAlerts() {
        return getDashboardSummary().alerts();
    }

    public List<Map<String, Object>> getInventoryTrends() {
        return getDashboardSummary().monthlyConsumption();
    }

    private List<DashboardAlertDto> buildSmartAlerts(
            ShortageSummaryDto shortages,
            OverstockSummaryDto overstock,
            MaintenanceSummaryDto maintenance,
            SupplierPerformanceSummaryDto suppliers
    ) {
        List<DashboardAlertDto> alerts = new ArrayList<>();
        shortages.items().stream()
                .filter(i -> "CRITICAL".equals(i.stockoutRisk()))
                .limit(3)
                .forEach(i -> alerts.add(new DashboardAlertDto(
                        "ALT-SHORT-" + i.partCode(), "CRITICAL", "SHORTAGE",
                        "Critical Shortage: " + i.partName(),
                        i.recommendation(), i.partCode()
                )));

        shortages.items().stream()
                .filter(i -> "HIGH".equals(i.stockoutRisk()))
                .limit(2)
                .forEach(i -> alerts.add(new DashboardAlertDto(
                        "ALT-LOW-" + i.partCode(), "HIGH", "REORDER_POINT",
                        "Below Reorder Point: " + i.partCode(),
                        i.recommendation(), i.partCode()
                )));

        overstock.items().stream()
                .limit(2)
                .forEach(o -> alerts.add(new DashboardAlertDto(
                        "ALT-OVER-" + o.partCode(), "MEDIUM", "OVERSTOCK",
                        "Excess Inventory: " + o.partName(),
                        o.recommendation(), o.partCode()
                )));

        maintenance.machinePriorities().stream()
                .filter(m -> m.ruleBasedRiskScore() >= 65)
                .limit(2)
                .forEach(m -> alerts.add(new DashboardAlertDto(
                        "ALT-MAINT-" + m.machineCode(), "CRITICAL", "MACHINE_RISK",
                        "High Operational Risk: " + m.machineName(),
                        m.recommendation(), m.machineCode()
                )));

        suppliers.delayedPurchaseOrders().stream()
                .limit(2)
                .forEach(po -> alerts.add(new DashboardAlertDto(
                        "ALT-SUP-" + po.poNumber(), "HIGH", "SUPPLIER_DELAY",
                        "Supplier Delivery Delay: " + po.supplierName(),
                        String.format("PO %s for %s (%s) promised %s is delayed (%s days).",
                                po.poNumber(), po.partName(), po.partCode(), po.promisedDeliveryDate(),
                                po.delayDays() != null ? po.delayDays() : 0),
                        po.supplierCode()
                )));

        return alerts;
    }

    private Map<String, Object> mapOf(String k1, Object v1, String k2, Object v2) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put(k1, v1);
        m.put(k2, v2);
        return m;
    }

    private Map<String, Object> mapOf(String k1, Object v1, String k2, Object v2, String k3, Object v3) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put(k1, v1);
        m.put(k2, v2);
        m.put(k3, v3);
        return m;
    }
}
