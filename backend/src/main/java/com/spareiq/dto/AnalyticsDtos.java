package com.spareiq.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public class AnalyticsDtos {

    public record SparePartSummaryDto(
            Long id,
            String partCode,
            String partNumber,
            String partName,
            String category,
            String manufacturer,
            Long compatibleAssetId,
            String compatibleMachineCode,
            String compatibleMachine,
            Long supplierId,
            String supplierCode,
            String supplierName,
            Integer currentStock,
            Integer reservedStock,
            Integer availableStock,
            Integer minimumStock,
            Integer safetyStock,
            Integer reorderPoint,
            BigDecimal unitCost,
            BigDecimal totalValue,
            Double monthlyDemand,
            Integer leadTimeDays,
            String criticality,
            String stockoutRisk,
            String status,
            String storageLocation,
            String unitOfMeasure,
            String lastConsumptionDate
    ) {}

    public record SparePartRequest(
            String partCode,
            String partNumber,
            String partName,
            String category,
            String manufacturer,
            Long compatibleAssetId,
            Long supplierId,
            Integer currentStock,
            Integer reservedStock,
            Integer minimumStock,
            Integer safetyStock,
            BigDecimal unitCost,
            Double monthlyDemand,
            Integer leadTimeDays,
            String criticality,
            String storageLocation,
            String unitOfMeasure
    ) {}

    public record InventoryTransactionDto(
            Long id,
            String transactionCode,
            String partCode,
            String partName,
            String machineCode,
            String machineName,
            String transactionType,
            Integer quantity,
            BigDecimal unitCost,
            String transactionDate,
            String referenceNo,
            String notes
    ) {}

    public record WorkOrderDto(
            Long id,
            String workOrderCode,
            Long assetId,
            String machineCode,
            String machineName,
            String machineCategory,
            String assetCriticality,
            Long sparePartId,
            String partCode,
            String partName,
            Integer requiredPartQty,
            Integer partAvailableStock,
            boolean partSufficient,
            String title,
            String description,
            String failureMode,
            String maintenanceType,
            String priority,
            String status,
            String scheduledDate,
            String completedDate,
            Double downtimeHours,
            BigDecimal estimatedCost,
            BigDecimal actualCost,
            String assignedTechnician
    ) {}

    public record WorkOrderCreateRequest(
            Long assetId,
            Long sparePartId,
            Integer requiredPartQty,
            String title,
            String description,
            String failureMode,
            String maintenanceType,
            String priority,
            String scheduledDate,
            Double downtimeHours,
            BigDecimal estimatedCost,
            String assignedTechnician
    ) {}

    public record SparePartDetailDto(
            SparePartSummaryDto part,
            SupplierSummaryDto supplier,
            MachineRiskDto compatibleAsset,
            List<InventoryTransactionDto> transactions,
            List<WorkOrderDto> workOrders,
            PartForecastDto forecast
    ) {}

    public record ForecastPoint(
            String period,
            Double actualDemand,
            Double predictedDemand,
            Double lowerBound,
            Double upperBound,
            boolean isForecast
    ) {}

    public record PartForecastDto(
            Long partId,
            String partCode,
            String partName,
            String category,
            Integer availableStock,
            Double historicalAvgMonthly,
            Double nextMonthPredicted,
            Double next3MonthsPredicted,
            Double next6MonthsPredicted,
            Double weeklyEstimate,
            Double dailyEstimate,
            boolean hasWeeklyHistory,
            boolean hasDailyHistory,
            String trendDirection,
            Double trendSlopePerMonth,
            Double seasonalityIndex,
            boolean seasonalFluctuationDetected,
            Double mae,
            Double mapePercent,
            String confidenceLevel,
            String forecastPeriodLabel,
            String algorithmUsed,
            String limitations,
            String recommendation,
            List<ForecastPoint> series
    ) {}

    public record ForecastSummaryDto(
            String forecastPeriodLabel,
            String algorithmSummary,
            String limitations,
            List<ForecastPoint> aggregateMonthlySeries,
            List<Map<String, Object>> categoryDemandDistribution,
            List<PartForecastDto> topHighDemandParts,
            List<PartForecastDto> increasingTrendParts,
            List<PartForecastDto> allPartForecasts
    ) {}

    public record ShortageItemDto(
            Long partId,
            String partCode,
            String partName,
            String category,
            String supplierName,
            String compatibleMachine,
            Integer currentStock,
            Integer reservedStock,
            Integer availableStock,
            Integer minimumStock,
            Integer safetyStock,
            Integer reorderPoint,
            Double predictedMonthlyDemand,
            Integer leadTimeDays,
            Double daysOfSupply,
            String criticality,
            String stockoutRisk,
            Integer recommendedReorderQty,
            BigDecimal estimatedReorderCost,
            String openPoStatus,
            String recommendation
    ) {}

    public record PurchaseOrderDto(
            Long id,
            String poNumber,
            String supplierCode,
            String supplierName,
            String partCode,
            String partName,
            Integer orderedQuantity,
            Integer receivedQuantity,
            BigDecimal unitCost,
            BigDecimal totalAmount,
            String orderDate,
            String promisedDeliveryDate,
            String actualDeliveryDate,
            Integer delayDays,
            String status
    ) {}

    public record ShortageSummaryDto(
            long criticalCount,
            long highCount,
            long mediumCount,
            long lowCount,
            BigDecimal totalReplenishmentCost,
            List<ShortageItemDto> items,
            List<PurchaseOrderDto> openPurchaseOrders,
            List<Map<String, Object>> riskDistribution
    ) {}

    public record OverstockItemDto(
            Long partId,
            String partCode,
            String partName,
            String category,
            Integer currentStock,
            Integer availableStock,
            Double avgMonthlyConsumption,
            Double monthsOfSupply,
            Integer excessQuantity,
            BigDecimal unitCost,
            BigDecimal totalHoldingValue,
            BigDecimal excessInventoryValue,
            BigDecimal estimatedAnnualSavings,
            Double annualizedTurnover,
            String classification,
            String lastConsumptionDate,
            String recommendation
    ) {}

    public record OverstockSummaryDto(
            BigDecimal totalExcessInventoryValue,
            BigDecimal potentialAnnualSavings,
            long slowMovingCount,
            long nonMovingDeadStockCount,
            Integer totalExcessUnits,
            Double averageInventoryTurnover,
            String businessRulesExplanation,
            List<OverstockItemDto> items
    ) {}

    public record MachineRiskDto(
            Long assetId,
            String machineCode,
            String machineName,
            String machineCategory,
            String plantLocation,
            String manufacturer,
            String assetCriticality,
            Integer failureHistoryCount,
            String lastMaintenanceDate,
            String nextPlannedMaintenance,
            Double downtimeHours,
            String primaryFailureMode,
            String operationalStatus,
            int ruleBasedRiskScore,
            String riskScoreLabel,
            String maintenancePriority,
            List<String> associatedPartCodes,
            boolean hasPartShortage,
            String recommendation
    ) {}

    public record MaintenanceSummaryDto(
            long activeWorkOrders,
            long overdueWorkOrders,
            long waitingPartsCount,
            long highRiskMachinesCount,
            Double totalDowntimeHours,
            BigDecimal totalMaintenanceCost,
            String riskMethodologyNote,
            List<MachineRiskDto> machinePriorities,
            List<WorkOrderDto> workOrders,
            List<Map<String, Object>> priorityDistribution,
            List<Map<String, Object>> monthlyMaintenanceCosts
    ) {}

    public record SupplierSummaryDto(
            Long id,
            String supplierCode,
            String supplierName,
            String location,
            String contactName,
            String contactEmail,
            String contactPhone,
            Integer estimatedLeadTimeDays,
            Double recordedOnTimeDeliveryRate,
            long totalRecordedPos,
            long delayedPoCount,
            Double avgRecordedDelayDays,
            Double qualityRating,
            String paymentTerms,
            boolean preferredSupplier,
            long suppliedPartsCount,
            long criticalPartsImpacted,
            List<String> suppliedPartCodes,
            String performanceLabel
    ) {}

    public record SupplierPerformanceSummaryDto(
            long totalSuppliers,
            long delayedSuppliersCount,
            Double averageEstimatedLeadTimeDays,
            Double averageRecordedOnTimeRate,
            String dataBasisNote,
            List<SupplierSummaryDto> suppliers,
            List<PurchaseOrderDto> delayedPurchaseOrders,
            Map<String, List<String>> alternativeSuppliersByCategory
    ) {}

    public record DashboardAlertDto(
            String id,
            String severity,
            String category,
            String title,
            String message,
            String entityCode
    ) {}

    public record DashboardSummaryDto(
            long totalSpareParts,
            BigDecimal totalInventoryValue,
            long availableStockUnits,
            long reservedStockUnits,
            long lowStockItems,
            long criticalShortages,
            long overstockedItems,
            long activeMaintenanceOrders,
            long highRiskMachines,
            long delayedSuppliers,
            List<DashboardAlertDto> alerts,
            List<Map<String, Object>> inventoryDistribution,
            List<Map<String, Object>> monthlyConsumption,
            List<ForecastPoint> forecastVsActual,
            List<Map<String, Object>> inventoryValueByCategory,
            List<Map<String, Object>> criticalityDistribution,
            List<Map<String, Object>> supplierDeliveryPerformance,
            List<Map<String, Object>> maintenancePriorityDistribution,
            List<Map<String, Object>> monthlyMaintenanceCosts
    ) {}

    public record AiRecommendationDto(
            Long id,
            String recommendationCode,
            String category,
            String riskLevel,
            String problemDetected,
            String supportingData,
            String recommendedAction,
            String reason,
            String relatedCode,
            String status,
            String createdAt
    ) {}
}
