package com.spareiq.service;

import com.spareiq.entity.Asset;
import com.spareiq.entity.SparePart;
import com.spareiq.entity.enums.CriticalityLevel;
import com.spareiq.entity.enums.MaintenancePriority;
import com.spareiq.entity.enums.RiskLevel;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/**
 * Shared, transparent business-rule calculations used consistently across
 * inventory, shortage, overstock, maintenance, dashboard, and AI RAG services.
 */
public final class RiskAnalyticsHelper {

    private RiskAnalyticsHelper() {}

    public static int computeReorderPoint(SparePart part, double predictedMonthlyDemand) {
        int minStock = part.getMinimumStock() != null ? part.getMinimumStock() : 0;
        int safety = part.getSafetyStock() != null ? part.getSafetyStock() : 0;
        int leadDays = part.getLeadTimeDays() != null ? part.getLeadTimeDays() : 10;
        double leadTimeDemand = (Math.max(0.0, predictedMonthlyDemand) / 30.0) * leadDays;
        int calculated = (int) Math.ceil(leadTimeDemand + safety);
        return Math.max(minStock, calculated);
    }

    public static double computeDaysOfSupply(int availableStock, double predictedMonthlyDemand) {
        if (predictedMonthlyDemand <= 0.0) {
            return 999.0;
        }
        double dailyDemand = predictedMonthlyDemand / 30.0;
        return Math.round((availableStock / dailyDemand) * 10.0) / 10.0;
    }

    public static RiskLevel computeStockoutRisk(SparePart part, double predictedMonthlyDemand) {
        int available = part.getAvailableStock();
        int safety = part.getSafetyStock() != null ? part.getSafetyStock() : 0;
        int minimum = part.getMinimumStock() != null ? part.getMinimumStock() : 0;
        int leadDays = part.getLeadTimeDays() != null ? part.getLeadTimeDays() : 10;
        int reorderPoint = computeReorderPoint(part, predictedMonthlyDemand);
        double daysOfSupply = computeDaysOfSupply(available, predictedMonthlyDemand);

        if (available == 0 && (predictedMonthlyDemand > 0 || part.getCriticality() == CriticalityLevel.CRITICAL)) {
            return RiskLevel.CRITICAL;
        }
        if (available <= safety && predictedMonthlyDemand > 0) {
            return RiskLevel.CRITICAL;
        }
        if (daysOfSupply < leadDays && (part.getCriticality() == CriticalityLevel.CRITICAL || part.getCriticality() == CriticalityLevel.HIGH)) {
            return RiskLevel.CRITICAL;
        }
        if (available <= minimum || (predictedMonthlyDemand > 0 && available < predictedMonthlyDemand) || daysOfSupply <= leadDays * 1.25) {
            return RiskLevel.HIGH;
        }
        if (available <= reorderPoint * 1.2 && predictedMonthlyDemand > 0) {
            return RiskLevel.MEDIUM;
        }
        return RiskLevel.LOW;
    }

    public static String computeInventoryStatus(SparePart part, double predictedMonthlyDemand) {
        int available = part.getAvailableStock();
        if (available == 0) {
            return "OUT_OF_STOCK";
        }
        RiskLevel risk = computeStockoutRisk(part, predictedMonthlyDemand);
        if (risk == RiskLevel.CRITICAL) {
            return "CRITICAL";
        }
        if (risk == RiskLevel.HIGH || available <= part.getMinimumStock()) {
            return "LOW_STOCK";
        }
        if (computeExcessQuantity(part, predictedMonthlyDemand) > 0) {
            return "OVERSTOCKED";
        }
        return "HEALTHY";
    }

    public static int computeRecommendedReorderQty(SparePart part, double predictedMonthlyDemand) {
        RiskLevel risk = computeStockoutRisk(part, predictedMonthlyDemand);
        if (risk == RiskLevel.LOW) {
            return 0;
        }
        int safety = part.getSafetyStock() != null ? part.getSafetyStock() : 0;
        int target = Math.max(part.getMinimumStock() * 2, (int) Math.ceil(predictedMonthlyDemand * 2.0 + safety));
        return Math.max(0, target - part.getAvailableStock());
    }

    public static int computeExcessQuantity(SparePart part, double avgMonthlyConsumption) {
        int available = part.getAvailableStock();
        if (available <= 0) {
            return 0;
        }
        int safety = part.getSafetyStock() != null ? part.getSafetyStock() : 0;
        int minimum = part.getMinimumStock() != null ? part.getMinimumStock() : 0;
        if (avgMonthlyConsumption <= 0.01) {
            // Non-moving / dead stock: anything above safety stock is excess
            return Math.max(0, available - safety);
        }
        int targetMax = Math.max(minimum, (int) Math.ceil(avgMonthlyConsumption * 2.0 + safety));
        // Flag as excess when stock exceeds 2.5 months of supply and exceeds target max
        double monthsSupply = available / avgMonthlyConsumption;
        if (monthsSupply <= 2.5 || available <= targetMax) {
            return 0;
        }
        return Math.max(0, available - targetMax);
    }

    public static String classifyOverstock(SparePart part, double avgMonthlyConsumption) {
        int available = part.getAvailableStock();
        if (available > 0 && avgMonthlyConsumption <= 0.01) {
            return "NON_MOVING_DEAD_STOCK";
        }
        if (avgMonthlyConsumption > 0 && (available / avgMonthlyConsumption) > 6.0) {
            return "SLOW_MOVING";
        }
        if (computeExcessQuantity(part, avgMonthlyConsumption) > 0) {
            return "EXCESS_INVENTORY";
        }
        return "NORMAL";
    }

    public static BigDecimal computeTotalValue(SparePart part) {
        int stock = part.getCurrentStock() != null ? part.getCurrentStock() : 0;
        BigDecimal cost = part.getUnitCost() != null ? part.getUnitCost() : BigDecimal.ZERO;
        return cost.multiply(BigDecimal.valueOf(stock));
    }

    /**
     * Explainable rule-based operational risk score (0-100) for an asset.
     */
    public static int computeRuleBasedMachineRiskScore(Asset asset, boolean hasAssociatedPartShortage) {
        int score = switch (asset.getAssetCriticality()) {
            case CRITICAL -> 35;
            case HIGH -> 25;
            case MEDIUM -> 15;
            case LOW -> 5;
        };

        LocalDate today = LocalDate.now();
        if (asset.getNextPlannedMaintenance() != null) {
            long daysUntil = ChronoUnit.DAYS.between(today, asset.getNextPlannedMaintenance());
            if (daysUntil < 0) {
                score += 25; // Overdue maintenance
            } else if (daysUntil <= 7) {
                score += 18;
            } else if (daysUntil <= 14) {
                score += 10;
            }
        }

        int failures = asset.getFailureHistoryCount() != null ? asset.getFailureHistoryCount() : 0;
        double downtime = asset.getDowntimeHours() != null ? asset.getDowntimeHours() : 0.0;
        score += Math.min(20, failures * 3 + (int) (downtime / 15.0));

        if (hasAssociatedPartShortage) {
            score += 20;
        }

        return Math.min(100, score);
    }

    public static MaintenancePriority priorityFromRiskScore(int score) {
        if (score >= 80) return MaintenancePriority.EMERGENCY;
        if (score >= 65) return MaintenancePriority.CRITICAL;
        if (score >= 45) return MaintenancePriority.HIGH;
        if (score >= 25) return MaintenancePriority.MEDIUM;
        return MaintenancePriority.LOW;
    }
}
