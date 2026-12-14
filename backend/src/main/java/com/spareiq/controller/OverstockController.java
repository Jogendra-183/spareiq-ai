package com.spareiq.controller;

import com.spareiq.dto.AnalyticsDtos.OverstockItemDto;
import com.spareiq.dto.AnalyticsDtos.OverstockSummaryDto;
import com.spareiq.service.OverstockService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/overstock")
public class OverstockController {

    private final OverstockService overstockService;

    public OverstockController(OverstockService overstockService) {
        this.overstockService = overstockService;
    }

    @GetMapping
    public List<OverstockItemDto> list() {
        return overstockService.getOverstockSummary().items();
    }

    @GetMapping("/summary")
    public OverstockSummaryDto summary() {
        return overstockService.getOverstockSummary();
    }
}
