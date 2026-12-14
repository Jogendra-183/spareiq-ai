package com.spareiq.controller;

import com.spareiq.dto.AnalyticsDtos.*;
import com.spareiq.service.MaintenanceService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/maintenance")
public class MaintenanceController {

    private final MaintenanceService maintenanceService;

    public MaintenanceController(MaintenanceService maintenanceService) {
        this.maintenanceService = maintenanceService;
    }

    @GetMapping
    public MaintenanceSummaryDto summary() {
        return maintenanceService.getMaintenanceSummary();
    }

    @GetMapping("/priorities")
    public List<MachineRiskDto> priorities() {
        return maintenanceService.getMachinePriorities();
    }

    @PostMapping("/work-orders")
    public ResponseEntity<WorkOrderDto> createWorkOrder(@Valid @RequestBody WorkOrderCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(maintenanceService.createWorkOrder(request));
    }

    @PatchMapping("/work-orders/{id}/status")
    public WorkOrderDto updateStatus(@PathVariable Long id, @RequestBody Map<String, String> body) {
        return maintenanceService.updateWorkOrderStatus(id, body.get("status"));
    }
}
