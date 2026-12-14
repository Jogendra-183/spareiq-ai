package com.spareiq.ai;

import com.spareiq.dto.AnalyticsDtos.*;
import com.spareiq.entity.KeywordDictionary;
import com.spareiq.entity.MlModel;
import com.spareiq.entity.MlModelMetric;
import com.spareiq.entity.MlPrediction;
import com.spareiq.repository.KeywordDictionaryRepository;
import com.spareiq.repository.MlModelMetricRepository;
import com.spareiq.repository.MlModelRepository;
import com.spareiq.repository.MlPredictionRepository;
import com.spareiq.service.*;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Retrieval-Augmented Generation (RAG) context builder grounded strictly in
 * live PostgreSQL data and calculated SpareIQ analytics.
 */
@Component
public class ManufacturingRagContextBuilder {

    private final DashboardService dashboardService;
    private final SparePartService sparePartService;
    private final ShortageService shortageService;
    private final OverstockService overstockService;
    private final MaintenanceService maintenanceService;
    private final SupplierService supplierService;
    private final ForecastingService forecastingService;
    private final KeywordDictionaryRepository keywordRepository;
    private final MlModelRepository mlModelRepository;
    private final MlModelMetricRepository mlModelMetricRepository;
    private final MlPredictionRepository mlPredictionRepository;

    public ManufacturingRagContextBuilder(
            DashboardService dashboardService,
            SparePartService sparePartService,
            ShortageService shortageService,
            OverstockService overstockService,
            MaintenanceService maintenanceService,
            SupplierService supplierService,
            ForecastingService forecastingService,
            KeywordDictionaryRepository keywordRepository,
            MlModelRepository mlModelRepository,
            MlModelMetricRepository mlModelMetricRepository,
            MlPredictionRepository mlPredictionRepository
    ) {
        this.dashboardService = dashboardService;
        this.sparePartService = sparePartService;
        this.shortageService = shortageService;
        this.overstockService = overstockService;
        this.maintenanceService = maintenanceService;
        this.supplierService = supplierService;
        this.forecastingService = forecastingService;
        this.keywordRepository = keywordRepository;
        this.mlModelRepository = mlModelRepository;
        this.mlModelMetricRepository = mlModelMetricRepository;
        this.mlPredictionRepository = mlPredictionRepository;
    }

    public RagContextResult buildContext(String userQuery) {
        String q = userQuery != null ? userQuery.toLowerCase() : "";
        Set<String> matchedCodes = new LinkedHashSet<>();
        List<String> topics = new ArrayList<>();

        // 1. Expand query via keyword_dictionary synonyms
        for (KeywordDictionary kw : keywordRepository.findAll()) {
            boolean hit = q.contains(kw.getKeyword().toLowerCase());
            if (!hit && kw.getSynonyms() != null) {
                for (String syn : kw.getSynonyms().split(",")) {
                    if (!syn.isBlank() && q.contains(syn.trim().toLowerCase())) {
                        hit = true;
                        break;
                    }
                }
            }
            if (hit && kw.getMappedCode() != null && !kw.getMappedCode().isBlank()) {
                matchedCodes.add(kw.getMappedCode().toUpperCase());
            }
        }

        DashboardSummaryDto dash = dashboardService.getDashboardSummary();
        List<SparePartSummaryDto> allParts = sparePartService.listParts(null, null, null, "partCode", "asc");
        ShortageSummaryDto shortages = shortageService.getShortageSummary("ALL");
        OverstockSummaryDto overstock = overstockService.getOverstockSummary();
        MaintenanceSummaryDto maintenance = maintenanceService.getMaintenanceSummary();
        SupplierPerformanceSummaryDto suppliers = supplierService.getSupplierPerformance();
        ForecastSummaryDto forecasts = forecastingService.getForecastSummary();

        StringBuilder ctx = new StringBuilder();
        ctx.append("=== LIVE PLANT KPI SUMMARY (FROM POSTGRESQL) ===\n");
        ctx.append(String.format("- Total Spare Parts: %d | Total Inventory Value: $%,.2f | Available Units: %d | Reserved Units: %d\n",
                dash.totalSpareParts(), dash.totalInventoryValue(), dash.availableStockUnits(), dash.reservedStockUnits()));
        ctx.append(String.format("- Low Stock Items: %d | Critical Shortages: %d | Overstocked Items: %d (Excess Value: $%,.2f)\n",
                dash.lowStockItems(), dash.criticalShortages(), dash.overstockedItems(), overstock.totalExcessInventoryValue()));
        ctx.append(String.format("- Active Maintenance Orders: %d | High-Risk Machines: %d | Delayed Suppliers: %d\n\n",
                dash.activeMaintenanceOrders(), dash.highRiskMachines(), dash.delayedSuppliers()));
        topics.add("KPI Overview");

        // Determine intent flags
        boolean askInventory = containsAny(q, "all", "available", "zero stock", "inventory", "value", "consumption", "part", "sp0") || !matchedCodes.isEmpty();
        boolean askShortage = containsAny(q, "shortage", "run out", "out of stock", "critical", "reorder", "low stock", "risk", "pump", "report", "biggest", "today");
        boolean askOverstock = containsAny(q, "overstock", "excess", "slow", "dead", "blocked", "stop purchasing", "reduce", "cost", "report");
        boolean askMaintenance = containsAny(q, "machine", "maintenance", "failure", "downtime", "upcoming", "work order", "mch", "report", "biggest", "today");
        boolean askSupplier = containsAny(q, "supplier", "lead time", "delay", "delivery", "vendor", "sup0", "report", "biggest");
        boolean askForecast = containsAny(q, "forecast", "predict", "trend", "demand", "next month", "consumption", "report");

        // Always include targeted matched parts if any part codes/names matched
        List<SparePartSummaryDto> matchedParts = allParts.stream()
                .filter(p -> matchedCodes.contains(p.partCode().toUpperCase())
                        || q.contains(p.partCode().toLowerCase())
                        || q.contains(p.partName().toLowerCase())
                        || (p.compatibleMachineCode() != null && q.contains(p.compatibleMachineCode().toLowerCase())))
                .toList();

        if (!matchedParts.isEmpty() || askInventory) {
            topics.add("Spare Parts Inventory");
            List<SparePartSummaryDto> subset = !matchedParts.isEmpty() ? matchedParts : allParts;
            ctx.append("=== SPARE PARTS INVENTORY (").append(subset.size()).append(" RECORDS) ===\n");
            ctx.append("PartCode | PartName | Category | Stock(Curr/Res/Avail) | Min/Safety/ROP | MonthlyDemand | UnitCost | LeadTime | Criticality | Risk | Status | Supplier | Machine\n");
            for (SparePartSummaryDto p : subset.stream().limit(26).toList()) {
                ctx.append(String.format("%s | %s | %s | %d/%d/%d | %d/%d/%d | %.1f | $%.2f | %dd | %s | %s | %s | %s | %s\n",
                        p.partCode(), p.partName(), p.category(),
                        p.currentStock(), p.reservedStock(), p.availableStock(),
                        p.minimumStock(), p.safetyStock(), p.reorderPoint(),
                        p.monthlyDemand(), p.unitCost(), p.leadTimeDays(),
                        p.criticality(), p.stockoutRisk(), p.status(),
                        p.supplierName(), p.compatibleMachine()));
            }
            ctx.append("\n");
        }

        Map<String, Object> chartData = null;

        if (askShortage || matchedCodes.contains("SHORTAGE")) {
            topics.add("Shortage Intelligence");
            List<ShortageItemDto> riskItems = shortages.items().stream()
                    .filter(i -> !"LOW".equals(i.stockoutRisk()))
                    .toList();
            ctx.append("=== SHORTAGE & STOCKOUT RISK ITEMS ===\n");
            for (ShortageItemDto s : riskItems) {
                ctx.append(String.format("- [%s] %s (%s): Avail=%d, Reserved=%d, PredDemand=%.1f/mo, ROP=%d, LeadTime=%dd, DaysOfSupply=%.1fd, RecReorder=%d ($%,.2f), OpenPO=%s\n",
                        s.stockoutRisk(), s.partName(), s.partCode(), s.availableStock(), s.reservedStock(),
                        s.predictedMonthlyDemand(), s.reorderPoint(), s.leadTimeDays(), s.daysOfSupply(),
                        s.recommendedReorderQty(), s.estimatedReorderCost(), s.openPoStatus()));
            }
            ctx.append("\n");
            if (chartData == null) {
                chartData = Map.of(
                        "title", "At-Risk Spare Parts (Available vs Reorder Point)",
                        "type", "bar",
                        "data", riskItems.stream().limit(6).map(i -> Map.of(
                                "name", i.partCode(),
                                "available", i.availableStock(),
                                "reorderPoint", i.reorderPoint()
                        )).toList()
                );
            }
        }

        if (askOverstock || matchedCodes.contains("OVERSTOCK")) {
            topics.add("Overstock Analysis");
            ctx.append(String.format("=== OVERSTOCK & DEAD STOCK (Total Excess Value: $%,.2f | Potential 20%% Annual Savings: $%,.2f) ===\n",
                    overstock.totalExcessInventoryValue(), overstock.potentialAnnualSavings()));
            for (OverstockItemDto o : overstock.items()) {
                ctx.append(String.format("- [%s] %s (%s): Avail=%d, MonthlyDemand=%.1f, MonthsSupply=%.1f, ExcessQty=%d, ExcessVal=$%,.2f, Turnover=%.2fx/yr\n",
                        o.classification(), o.partName(), o.partCode(), o.availableStock(), o.avgMonthlyConsumption(),
                        o.monthsOfSupply(), o.excessQuantity(), o.excessInventoryValue(), o.annualizedTurnover()));
            }
            ctx.append("\n");
        }

        if (askMaintenance) {
            topics.add("Maintenance & Machine Risk");
            ctx.append("=== MACHINE OPERATIONAL RISK (RULE-BASED SCORE 0-100) ===\n");
            for (MachineRiskDto m : maintenance.machinePriorities()) {
                ctx.append(String.format("- [%s | Score %d/100] %s (%s): Crit=%s, Status=%s, Failures=%d, Downtime=%.1fh, NextPM=%s, PartShortage=%s, Parts=%s\n",
                        m.maintenancePriority(), m.ruleBasedRiskScore(), m.machineName(), m.machineCode(),
                        m.assetCriticality(), m.operationalStatus(), m.failureHistoryCount(), m.downtimeHours(),
                        m.nextPlannedMaintenance(), m.hasPartShortage() ? "YES" : "NO", m.associatedPartCodes()));
            }
            ctx.append("\n=== ACTIVE MAINTENANCE WORK ORDERS ===\n");
            for (WorkOrderDto w : maintenance.workOrders().stream().filter(wo -> !"COMPLETED".equals(wo.status())).toList()) {
                ctx.append(String.format("- %s [%s/%s] %s on %s (%s): Scheduled=%s, ReqPart=%s x%d (Avail=%s)\n",
                        w.workOrderCode(), w.priority(), w.status(), w.title(), w.machineName(), w.machineCode(),
                        w.scheduledDate(), w.partCode() != null ? w.partCode() : "None",
                        w.requiredPartQty(), w.partAvailableStock() != null ? w.partAvailableStock() : "N/A"));
            }
            ctx.append("\n");
        }

        if (askSupplier || matchedCodes.contains("SUPPLIER")) {
            topics.add("Supplier Intelligence");
            ctx.append("=== SUPPLIER PERFORMANCE & DELAYED ORDERS ===\n");
            for (SupplierSummaryDto s : suppliers.suppliers()) {
                ctx.append(String.format("- %s (%s, %s): EstLeadTime=%dd, RecordedOnTimeRate=%s, DelayedPOs=%d/%d, Quality=%.1f/5, CriticalPartsImpacted=%d, Parts=%s\n",
                        s.supplierName(), s.supplierCode(), s.location(), s.estimatedLeadTimeDays(),
                        s.recordedOnTimeDeliveryRate() != null ? s.recordedOnTimeDeliveryRate() + "%" : "No recorded POs",
                        s.delayedPoCount(), s.totalRecordedPos(), s.qualityRating(), s.criticalPartsImpacted(), s.suppliedPartCodes()));
            }
            for (PurchaseOrderDto po : suppliers.delayedPurchaseOrders()) {
                ctx.append(String.format("  * Delayed PO %s (%s) for %s (%s): Promised=%s, Actual=%s, Delay=%dd, Status=%s\n",
                        po.poNumber(), po.supplierName(), po.partName(), po.partCode(),
                        po.promisedDeliveryDate(), po.actualDeliveryDate() != null ? po.actualDeliveryDate() : "Pending",
                        po.delayDays() != null ? po.delayDays() : 0, po.status()));
            }
            ctx.append("\n");
        }

        if (askForecast) {
            topics.add("Demand Forecasting");
            ctx.append("=== DEMAND FORECASTING HIGHLIGHTS (HOLT'S EXPONENTIAL SMOOTHING) ===\n");
            ctx.append("Forecast Period: ").append(forecasts.forecastPeriodLabel()).append("\n");
            for (PartForecastDto f : forecasts.topHighDemandParts()) {
                ctx.append(String.format("- %s (%s): HistAvg=%.1f/mo, NextMonthPred=%.1f, Next3M=%.1f, Avail=%d, Trend=%s (%.2f/mo), Confidence=%s\n",
                        f.partName(), f.partCode(), f.historicalAvgMonthly(), f.nextMonthPredicted(),
                        f.next3MonthsPredicted(), f.availableStock(), f.trendDirection(), f.trendSlopePerMonth(), f.confidenceLevel()));
            }
            ctx.append("\n");
        }

        // Retrieve persisted ML models & trained ML predictions from PostgreSQL when present
        List<MlModel> activeModels = mlModelRepository.findAllByOrderByTrainedAtDesc().stream()
                .filter(m -> "ACTIVE".equals(m.getStatus()))
                .toList();
        List<MlPrediction> mlPredictions = mlPredictionRepository.findAll();
        if (!activeModels.isEmpty() || !mlPredictions.isEmpty()) {
            topics.add("Trained ML Models & Predictions");
            ctx.append("=== TRAINED MACHINE LEARNING MODELS & PERSISTED PREDICTIONS ===\n");
            for (MlModel m : activeModels) {
                List<MlModelMetric> metrics = mlModelMetricRepository.findByMlModelId(m.getId());
                String metricStr = metrics.stream()
                        .filter(mt -> mt.getMetricValue() != null)
                        .map(mt -> mt.getMetricName() + "=" + mt.getMetricValue())
                        .collect(Collectors.joining(", "));
                ctx.append(String.format("- Active ML Model [%s]: %s (%s) | Metrics: %s\n",
                        m.getTaskType(), m.getAlgorithm(), m.getModelCode(), metricStr));
            }
            for (MlPrediction mp : mlPredictions.stream().limit(35).toList()) {
                ctx.append(String.format("  * [%s | %s] %s (%s): PredValue=%.2f, Label=%s, Confidence=%s\n",
                        mp.getTaskType(), mp.getSourceType(), mp.getEntityCode(), mp.getEntityName(),
                        mp.getPredictedValue() != null ? mp.getPredictedValue() : 0.0,
                        mp.getPredictedLabel() != null ? mp.getPredictedLabel() : "-",
                        mp.getConfidenceScore() != null ? mp.getConfidenceScore() : "N/A"));
            }
            ctx.append("\n");
        }

        return new RagContextResult(ctx.toString(), topics.stream().distinct().collect(Collectors.toList()), chartData);
    }

    private boolean containsAny(String haystack, String... needles) {
        for (String n : needles) {
            if (haystack.contains(n)) return true;
        }
        return false;
    }

    public record RagContextResult(String contextText, List<String> retrievedTopics, Map<String, Object> chartData) {}
}
