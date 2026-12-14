package com.spareiq.service;

import com.spareiq.dto.AnalyticsDtos.*;
import com.spareiq.entity.Asset;
import com.spareiq.entity.MaintenanceWorkOrder;
import com.spareiq.entity.SparePart;
import com.spareiq.entity.enums.MaintenancePriority;
import com.spareiq.entity.enums.RiskLevel;
import com.spareiq.entity.enums.WorkOrderStatus;
import com.spareiq.exception.ResourceNotFoundException;
import com.spareiq.repository.AssetRepository;
import com.spareiq.repository.MaintenanceWorkOrderRepository;
import com.spareiq.repository.SparePartRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class MaintenanceService {

    private final AssetRepository assetRepository;
    private final MaintenanceWorkOrderRepository workOrderRepository;
    private final SparePartRepository sparePartRepository;
    private final ForecastingService forecastingService;

    public MaintenanceService(
            AssetRepository assetRepository,
            MaintenanceWorkOrderRepository workOrderRepository,
            SparePartRepository sparePartRepository,
            ForecastingService forecastingService
    ) {
        this.assetRepository = assetRepository;
        this.workOrderRepository = workOrderRepository;
        this.sparePartRepository = sparePartRepository;
        this.forecastingService = forecastingService;
    }

    public MaintenanceSummaryDto getMaintenanceSummary() {
        List<Asset> assets = assetRepository.findAll();
        List<SparePart> parts = sparePartRepository.findAllWithRelations();
        List<MaintenanceWorkOrder> orders = workOrderRepository.findAllWithRelations();
        Map<Long, Double> predictedMap = forecastingService.computeNextMonthDemandMap(parts);

        Map<Long, List<SparePart>> partsByAsset = parts.stream()
                .filter(p -> p.getCompatibleAsset() != null)
                .collect(Collectors.groupingBy(p -> p.getCompatibleAsset().getId()));

        List<MachineRiskDto> machineRisks = new ArrayList<>();
        long highRiskCount = 0;
        for (Asset asset : assets) {
            List<SparePart> assocParts = partsByAsset.getOrDefault(asset.getId(), List.of());
            List<SparePart> shortParts = assocParts.stream()
                    .filter(p -> {
                        RiskLevel r = RiskAnalyticsHelper.computeStockoutRisk(p, predictedMap.getOrDefault(p.getId(), p.getMonthlyDemand()));
                        return r == RiskLevel.CRITICAL || r == RiskLevel.HIGH;
                    })
                    .toList();
            boolean hasShortage = !shortParts.isEmpty();
            int score = RiskAnalyticsHelper.computeRuleBasedMachineRiskScore(asset, hasShortage);
            MaintenancePriority priority = RiskAnalyticsHelper.priorityFromRiskScore(score);
            if (score >= 60) {
                highRiskCount++;
            }

            String rec;
            if (hasShortage) {
                String shortPartNames = shortParts.stream().map(p -> p.getPartName() + " (" + p.getPartCode() + ")").collect(Collectors.joining(", "));
                rec = String.format("%s (%s) has a rule-based operational risk score of %d/100. Associated spare part(s) [%s] are below reorder point. Schedule an inspection and arrange replenishment.",
                        asset.getMachineName(), asset.getMachineCode(), score, shortPartNames);
            } else if (asset.getNextPlannedMaintenance() != null && asset.getNextPlannedMaintenance().isBefore(LocalDate.now())) {
                rec = String.format("%s (%s) preventive maintenance was due on %s. Prioritize inspection immediately.",
                        asset.getMachineName(), asset.getMachineCode(), asset.getNextPlannedMaintenance());
            } else {
                rec = String.format("%s (%s) operational risk score is %d/100. Next planned maintenance: %s.",
                        asset.getMachineName(), asset.getMachineCode(), score,
                        asset.getNextPlannedMaintenance() != null ? asset.getNextPlannedMaintenance().toString() : "Not scheduled");
            }

            machineRisks.add(new MachineRiskDto(
                    asset.getId(), asset.getMachineCode(), asset.getMachineName(),
                    asset.getMachineCategory(), asset.getPlantLocation(), asset.getManufacturer(),
                    asset.getAssetCriticality().name(), asset.getFailureHistoryCount(),
                    asset.getLastMaintenanceDate() != null ? asset.getLastMaintenanceDate().toString() : null,
                    asset.getNextPlannedMaintenance() != null ? asset.getNextPlannedMaintenance().toString() : null,
                    asset.getDowntimeHours(), asset.getPrimaryFailureMode(), asset.getOperationalStatus().name(),
                    score, "Rule-Based Operational Risk Score (0-100)", priority.name(),
                    assocParts.stream().map(SparePart::getPartCode).toList(),
                    hasShortage, rec
            ));
        }

        machineRisks.sort(Comparator.comparingInt(MachineRiskDto::ruleBasedRiskScore).reversed());

        List<WorkOrderDto> woDtos = orders.stream().map(this::toWorkOrderDto).toList();
        long activeOrders = orders.stream().filter(w -> w.getStatus() != WorkOrderStatus.COMPLETED).count();
        long overdueOrders = orders.stream()
                .filter(w -> w.getStatus() != WorkOrderStatus.COMPLETED && w.getScheduledDate().isBefore(LocalDate.now()))
                .count();
        long waitingParts = orders.stream().filter(w -> w.getStatus() == WorkOrderStatus.WAITING_PARTS).count();
        double totalDowntime = assets.stream().mapToDouble(a -> a.getDowntimeHours() != null ? a.getDowntimeHours() : 0.0).sum();
        BigDecimal totalCost = orders.stream()
                .map(w -> w.getActualCost() != null ? w.getActualCost() : (w.getEstimatedCost() != null ? w.getEstimatedCost() : BigDecimal.ZERO))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<MaintenancePriority, Long> priorityCounts = orders.stream()
                .collect(Collectors.groupingBy(MaintenanceWorkOrder::getPriority, Collectors.counting()));
        List<Map<String, Object>> priorityDistribution = Arrays.stream(MaintenancePriority.values())
                .map(p -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("priority", p.name());
                    m.put("count", priorityCounts.getOrDefault(p, 0L));
                    return m;
                })
                .toList();

        DateTimeFormatter ymFmt = DateTimeFormatter.ofPattern("yyyy-MM");
        Map<String, BigDecimal> costByMonth = new TreeMap<>();
        for (MaintenanceWorkOrder w : orders) {
            String ym = w.getScheduledDate().format(ymFmt);
            BigDecimal c = w.getActualCost() != null ? w.getActualCost() : (w.getEstimatedCost() != null ? w.getEstimatedCost() : BigDecimal.ZERO);
            costByMonth.merge(ym, c, BigDecimal::add);
        }
        List<Map<String, Object>> monthlyCosts = costByMonth.entrySet().stream()
                .map(e -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("month", e.getKey());
                    m.put("cost", e.getValue());
                    return m;
                })
                .toList();

        return new MaintenanceSummaryDto(
                activeOrders, overdueOrders, waitingParts, highRiskCount,
                Math.round(totalDowntime * 10.0) / 10.0,
                totalCost,
                "Prioritization uses an explainable Rule-Based Operational Risk Score (0-100) combining asset criticality, maintenance schedule overdue days, historical failure/downtime counts, and linked spare part shortages (not a trained failure probability model).",
                machineRisks, woDtos, priorityDistribution, monthlyCosts
        );
    }

    public List<MachineRiskDto> getMachinePriorities() {
        return getMaintenanceSummary().machinePriorities();
    }

    @Transactional
    public WorkOrderDto createWorkOrder(WorkOrderCreateRequest req) {
        Asset asset = assetRepository.findById(req.assetId())
                .orElseThrow(() -> new ResourceNotFoundException("Asset not found: " + req.assetId()));
        SparePart part = null;
        if (req.sparePartId() != null) {
            part = sparePartRepository.findById(req.sparePartId())
                    .orElseThrow(() -> new ResourceNotFoundException("Spare part not found: " + req.sparePartId()));
        }
        MaintenanceWorkOrder wo = new MaintenanceWorkOrder();
        wo.setWorkOrderCode("WO-" + LocalDate.now().getYear() + "-" + String.format("%03d", workOrderRepository.count() + 101));
        wo.setAsset(asset);
        wo.setSparePart(part);
        int reqQty = req.requiredPartQty() != null ? req.requiredPartQty() : 1;
        wo.setRequiredPartQty(reqQty);
        wo.setTitle(req.title());
        wo.setDescription(req.description());
        wo.setFailureMode(req.failureMode());
        wo.setMaintenanceType(req.maintenanceType() != null ? req.maintenanceType() : "PREVENTIVE");
        wo.setPriority(req.priority() != null ? MaintenancePriority.valueOf(req.priority().toUpperCase()) : MaintenancePriority.HIGH);
        boolean insufficient = part != null && part.getAvailableStock() < reqQty;
        wo.setStatus(insufficient ? WorkOrderStatus.WAITING_PARTS : WorkOrderStatus.SCHEDULED);
        wo.setScheduledDate(req.scheduledDate() != null ? LocalDate.parse(req.scheduledDate()) : LocalDate.now().plusDays(3));
        wo.setDowntimeHours(req.downtimeHours() != null ? req.downtimeHours() : 0.0);
        wo.setEstimatedCost(req.estimatedCost() != null ? req.estimatedCost() : BigDecimal.ZERO);
        wo.setAssignedTechnician(req.assignedTechnician() != null ? req.assignedTechnician() : "Unassigned");
        wo = workOrderRepository.save(wo);
        return toWorkOrderDto(wo);
    }

    @Transactional
    public WorkOrderDto updateWorkOrderStatus(Long id, String status) {
        MaintenanceWorkOrder wo = workOrderRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Work order not found: " + id));
        WorkOrderStatus nextStatus = WorkOrderStatus.valueOf(status.trim().toUpperCase());
        wo.setStatus(nextStatus);
        if (nextStatus == WorkOrderStatus.COMPLETED && wo.getCompletedDate() == null) {
            wo.setCompletedDate(LocalDate.now());
        }
        wo = workOrderRepository.save(wo);
        return toWorkOrderDto(wo);
    }

    private WorkOrderDto toWorkOrderDto(MaintenanceWorkOrder w) {
        SparePart part = w.getSparePart();
        Integer avail = part != null ? part.getAvailableStock() : null;
        int reqQty = w.getRequiredPartQty() != null ? w.getRequiredPartQty() : 1;
        boolean sufficient = part == null || (avail != null && avail >= reqQty);
        return new WorkOrderDto(
                w.getId(), w.getWorkOrderCode(),
                w.getAsset().getId(), w.getAsset().getMachineCode(), w.getAsset().getMachineName(),
                w.getAsset().getMachineCategory(), w.getAsset().getAssetCriticality().name(),
                part != null ? part.getId() : null,
                part != null ? part.getPartCode() : null,
                part != null ? part.getPartName() : null,
                reqQty, avail, sufficient,
                w.getTitle(), w.getDescription(), w.getFailureMode(), w.getMaintenanceType(),
                w.getPriority().name(), w.getStatus().name(),
                w.getScheduledDate().toString(),
                w.getCompletedDate() != null ? w.getCompletedDate().toString() : null,
                w.getDowntimeHours(), w.getEstimatedCost(), w.getActualCost(), w.getAssignedTechnician()
        );
    }
}
