package com.spareiq.controller;

import com.spareiq.dto.AnalyticsDtos.SupplierPerformanceSummaryDto;
import com.spareiq.dto.AnalyticsDtos.SupplierSummaryDto;
import com.spareiq.service.SupplierService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/suppliers")
public class SupplierController {

    private final SupplierService supplierService;

    public SupplierController(SupplierService supplierService) {
        this.supplierService = supplierService;
    }

    @GetMapping
    public List<SupplierSummaryDto> list() {
        return supplierService.getSupplierPerformance().suppliers();
    }

    @GetMapping("/performance")
    public SupplierPerformanceSummaryDto performance() {
        return supplierService.getSupplierPerformance();
    }
}
