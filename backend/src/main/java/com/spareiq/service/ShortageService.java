package com.spareiq.service;

import com.spareiq.dto.AnalyticsDtos.*;
import com.spareiq.entity.PurchaseOrder;
import com.spareiq.entity.PurchaseOrderItem;
import com.spareiq.entity.SparePart;
import com.spareiq.entity.enums.PurchaseOrderStatus;
import com.spareiq.entity.enums.RiskLevel;
import com.spareiq.repository.PurchaseOrderRepository;
import com.spareiq.repository.SparePartRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class ShortageService {

    private final SparePartRepository sparePartRepository;
    private final PurchaseOrderRepository purchaseOrderRepository;
    private final ForecastingService forecastingService;

    public ShortageService(
            SparePartRepository sparePartRepository,
            PurchaseOrderRepository purchaseOrderRepository,
            ForecastingService forecastingService
    ) {
        this.sparePartRepository = sparePartRepository;
        this.purchaseOrderRepository = purchaseOrderRepository;
        this.forecastingService = forecastingService;
    }

    public ShortageSummaryDto getShortageSummary(String riskFilter) {
        List<SparePart> parts = sparePartRepository.findAllWithRelations();
        Map<Long, Double> predictedMap = forecastingService.computeNextMonthDemandMap(parts);
        List<PurchaseOrder> allPos = purchaseOrderRepository.findAllWithRelations();

        Map<Long, String> openPoByPart = new HashMap<>();
        List<PurchaseOrderDto> openPoDtos = new ArrayList<>();
        for (PurchaseOrder po : allPos) {
            boolean open = po.getStatus() == PurchaseOrderStatus.ORDERED
                    || po.getStatus() == PurchaseOrderStatus.IN_TRANSIT
                    || po.getStatus() == PurchaseOrderStatus.DELAYED;
            for (PurchaseOrderItem item : po.getItems()) {
                if (open) {
                    openPoByPart.putIfAbsent(item.getSparePart().getId(), po.getPoNumber() + " (" + po.getStatus().name() + ")");
                    openPoDtos.add(toPoDto(po, item));
                }
            }
        }

        List<ShortageItemDto> allItems = new ArrayList<>();
        long critical = 0, high = 0, medium = 0, low = 0;
        BigDecimal totalCost = BigDecimal.ZERO;

        for (SparePart p : parts) {
            double predDemand = predictedMap.getOrDefault(p.getId(), p.getMonthlyDemand());
            RiskLevel risk = RiskAnalyticsHelper.computeStockoutRisk(p, predDemand);
            switch (risk) {
                case CRITICAL -> critical++;
                case HIGH -> high++;
                case MEDIUM -> medium++;
                case LOW -> low++;
            }

            int reorderPoint = RiskAnalyticsHelper.computeReorderPoint(p, predDemand);
            double daysOfSupply = RiskAnalyticsHelper.computeDaysOfSupply(p.getAvailableStock(), predDemand);
            int recQty = RiskAnalyticsHelper.computeRecommendedReorderQty(p, predDemand);
            BigDecimal estCost = p.getUnitCost().multiply(BigDecimal.valueOf(recQty));
            if (risk == RiskLevel.CRITICAL || risk == RiskLevel.HIGH) {
                totalCost = totalCost.add(estCost);
            }

            String openPo = openPoByPart.getOrDefault(p.getId(), "NO_OPEN_PO");
            String rec = buildShortageRecommendation(p, predDemand, risk, recQty, openPo);

            if (riskFilter == null || riskFilter.isBlank() || "ALL".equalsIgnoreCase(riskFilter)
                    || risk.name().equalsIgnoreCase(riskFilter)) {
                allItems.add(new ShortageItemDto(
                        p.getId(), p.getPartCode(), p.getPartName(), p.getCategory(),
                        p.getSupplier() != null ? p.getSupplier().getSupplierName() : "Unassigned",
                        p.getCompatibleMachineNames(),
                        p.getCurrentStock(), p.getReservedStock(), p.getAvailableStock(),
                        p.getMinimumStock(), p.getSafetyStock(), reorderPoint,
                        Math.round(predDemand * 10.0) / 10.0,
                        p.getLeadTimeDays(), daysOfSupply,
                        p.getCriticality().name(), risk.name(),
                        recQty, estCost, openPo, rec
                ));
            }
        }

        allItems.sort(Comparator
                .comparingInt((ShortageItemDto s) -> riskRank(s.stockoutRisk()))
                .thenComparingDouble(ShortageItemDto::daysOfSupply));

        List<Map<String, Object>> riskDist = List.of(
                Map.of("risk", "CRITICAL", "count", critical),
                Map.of("risk", "HIGH", "count", high),
                Map.of("risk", "MEDIUM", "count", medium),
                Map.of("risk", "LOW", "count", low)
        );

        return new ShortageSummaryDto(critical, high, medium, low, totalCost, allItems, openPoDtos, riskDist);
    }

    public List<ShortageItemDto> getRecommendations() {
        return getShortageSummary("ALL").items().stream()
                .filter(i -> !"LOW".equals(i.stockoutRisk()))
                .toList();
    }

    public static PurchaseOrderDto toPoDto(PurchaseOrder po, PurchaseOrderItem item) {
        Integer delayDays = null;
        if (po.getPromisedDeliveryDate() != null) {
            if (po.getActualDeliveryDate() != null) {
                int diff = (int) ChronoUnit.DAYS.between(po.getPromisedDeliveryDate(), po.getActualDeliveryDate());
                delayDays = Math.max(0, diff);
            } else if (po.getStatus() == PurchaseOrderStatus.DELAYED || LocalDate.now().isAfter(po.getPromisedDeliveryDate())) {
                delayDays = (int) Math.max(0, ChronoUnit.DAYS.between(po.getPromisedDeliveryDate(), LocalDate.now()));
            }
        }
        return new PurchaseOrderDto(
                po.getId(), po.getPoNumber(),
                po.getSupplier().getSupplierCode(), po.getSupplier().getSupplierName(),
                item.getSparePart().getPartCode(), item.getSparePart().getPartName(),
                item.getOrderedQuantity(), item.getReceivedQuantity(),
                item.getUnitCost(), po.getTotalAmount(),
                po.getOrderDate().toString(),
                po.getPromisedDeliveryDate().toString(),
                po.getActualDeliveryDate() != null ? po.getActualDeliveryDate().toString() : null,
                delayDays, po.getStatus().name()
        );
    }

    private String buildShortageRecommendation(SparePart p, double predDemand, RiskLevel risk, int recQty, String openPo) {
        if (risk == RiskLevel.CRITICAL || risk == RiskLevel.HIGH) {
            return String.format("%s (%s) has only %d available units, while predicted monthly demand is %.1f units. Supplier lead time is %d days (%s). Reorder %d units immediately.",
                    p.getPartName(), p.getPartCode(), p.getAvailableStock(), predDemand,
                    p.getLeadTimeDays(), openPo.equals("NO_OPEN_PO") ? "no open PO" : openPo, recQty);
        }
        if (risk == RiskLevel.MEDIUM) {
            return String.format("%s (%s) is approaching reorder point (%d available vs %.1f predicted demand). Plan replenishment of %d units.",
                    p.getPartName(), p.getPartCode(), p.getAvailableStock(), predDemand, recQty);
        }
        return String.format("%s (%s) has healthy stock coverage (%d available units).", p.getPartName(), p.getPartCode(), p.getAvailableStock());
    }

    private int riskRank(String risk) {
        return switch (risk) {
            case "CRITICAL" -> 0;
            case "HIGH" -> 1;
            case "MEDIUM" -> 2;
            default -> 3;
        };
    }
}
