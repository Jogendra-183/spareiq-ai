package com.spareiq.controller;

import com.spareiq.dto.AnalyticsDtos.DashboardAlertDto;
import com.spareiq.dto.AnalyticsDtos.DashboardSummaryDto;
import com.spareiq.service.DashboardService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/summary")
    public DashboardSummaryDto summary() {
        return dashboardService.getDashboardSummary();
    }

    @GetMapping("/inventory-trends")
    public List<Map<String, Object>> inventoryTrends() {
        return dashboardService.getInventoryTrends();
    }

    @GetMapping("/alerts")
    public List<DashboardAlertDto> alerts() {
        return dashboardService.getAlerts();
    }
}
