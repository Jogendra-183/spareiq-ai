package com.spareiq.service;

import com.spareiq.dto.AnalyticsDtos.*;
import com.spareiq.entity.SparePart;
import com.spareiq.repository.SparePartRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

@Service
public class OverstockService {

    private static final BigDecimal CARRYING_COST_RATE = new BigDecimal("0.20");

    private final SparePartRepository sparePartRepository;

    public OverstockService(SparePartRepository sparePartRepository) {
        this.sparePartRepository = sparePartRepository;
    }

    public OverstockSummaryDto getOverstockSummary() {
        List<SparePart> parts = sparePartRepository.findAllWithRelations();
        List<OverstockItemDto> items = new ArrayList<>();

        BigDecimal totalExcessValue = BigDecimal.ZERO;
        BigDecimal totalPotentialSavings = BigDecimal.ZERO;
        long slowMovingCount = 0;
        long deadStockCount = 0;
        int totalExcessUnits = 0;
        double turnoverSum = 0.0;
        int turnoverCount = 0;

        for (SparePart p : parts) {
            double avgMonthly = p.getMonthlyDemand() != null ? p.getMonthlyDemand() : 0.0;
            int avail = p.getAvailableStock();
            int curr = p.getCurrentStock() != null ? p.getCurrentStock() : 0;
            double monthsSupply = avgMonthly > 0.01 ? Math.round((avail / avgMonthly) * 10.0) / 10.0 : (avail > 0 ? 999.0 : 0.0);
            int excessQty = RiskAnalyticsHelper.computeExcessQuantity(p, avgMonthly);
            String classification = RiskAnalyticsHelper.classifyOverstock(p, avgMonthly);

            BigDecimal holdingVal = RiskAnalyticsHelper.computeTotalValue(p);
            BigDecimal excessVal = p.getUnitCost().multiply(BigDecimal.valueOf(excessQty));
            BigDecimal savings = excessVal.multiply(CARRYING_COST_RATE).setScale(2, RoundingMode.HALF_UP);
            double turnover = curr > 0 ? Math.round(((avgMonthly * 12.0) / curr) * 100.0) / 100.0 : 0.0;

            if (curr > 0) {
                turnoverSum += turnover;
                turnoverCount++;
            }

            if ("NON_MOVING_DEAD_STOCK".equals(classification)) {
                deadStockCount++;
            } else if ("SLOW_MOVING".equals(classification)) {
                slowMovingCount++;
            }

            if (excessQty > 0 || !"NORMAL".equals(classification)) {
                totalExcessValue = totalExcessValue.add(excessVal);
                totalPotentialSavings = totalPotentialSavings.add(savings);
                totalExcessUnits += excessQty;

                String rec = buildRecommendation(p, avgMonthly, avail, excessQty, classification);
                items.add(new OverstockItemDto(
                        p.getId(), p.getPartCode(), p.getPartName(), p.getCategory(),
                        curr, avail, avgMonthly, monthsSupply, excessQty,
                        p.getUnitCost(), holdingVal, excessVal, savings, turnover,
                        classification,
                        p.getLastConsumptionDate() != null ? p.getLastConsumptionDate().toString() : "No record",
                        rec
                ));
            }
        }

        items.sort(Comparator.comparing(OverstockItemDto::excessInventoryValue).reversed());
        double avgTurnover = turnoverCount > 0 ? Math.round((turnoverSum / turnoverCount) * 100.0) / 100.0 : 0.0;

        String rules = "Transparent rules: Non-Moving/Dead Stock = 0 monthly consumption with available stock > safety stock; " +
                "Slow-Moving = >6 months of available supply; Excess Stock = available stock above max(minimumStock, 2.0x monthly demand + safetyStock) when supply exceeds 2.5 months. " +
                "Potential annual savings assumes a standard 20% annual inventory carrying cost on excess holding value.";

        return new OverstockSummaryDto(
                totalExcessValue,
                totalPotentialSavings,
                slowMovingCount,
                deadStockCount,
                totalExcessUnits,
                avgTurnover,
                rules,
                items
        );
    }

    private String buildRecommendation(SparePart p, double avgMonthly, int avail, int excessQty, String classification) {
        if ("NON_MOVING_DEAD_STOCK".equals(classification)) {
            return String.format("%s (%s) has %d available units with zero recent consumption. Freeze procurement and evaluate disposition or cross-plant transfer.",
                    p.getPartName(), p.getPartCode(), avail);
        }
        return String.format("%s (%s) has %d available units, while average monthly consumption is %.1f units (%d excess units). Review future purchasing requirements before placing another order.",
                p.getPartName(), p.getPartCode(), avail, avgMonthly, excessQty);
    }
}
