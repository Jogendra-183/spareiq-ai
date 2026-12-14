package com.spareiq.controller;

import com.spareiq.dto.AnalyticsDtos.*;
import com.spareiq.service.ReportService;
import com.spareiq.service.SparePartService;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/spare-parts")
public class SparePartController {

    private final SparePartService sparePartService;
    private final ReportService reportService;

    public SparePartController(SparePartService sparePartService, ReportService reportService) {
        this.sparePartService = sparePartService;
        this.reportService = reportService;
    }

    @GetMapping
    public Map<String, Object> list(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String criticality,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "partCode") String sortBy,
            @RequestParam(defaultValue = "asc") String sortDir,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size
    ) {
        List<SparePartSummaryDto> all = sparePartService.listParts(search, criticality, status, sortBy, sortDir);
        int from = Math.min(page * size, all.size());
        int to = Math.min(from + size, all.size());
        return Map.of(
                "content", all.subList(from, to),
                "totalElements", all.size(),
                "page", page,
                "size", size
        );
    }

    @GetMapping("/{id}")
    public SparePartDetailDto getOne(@PathVariable Long id) {
        return sparePartService.getPartDetail(id);
    }

    @PostMapping
    public ResponseEntity<SparePartSummaryDto> create(@Valid @RequestBody SparePartRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(sparePartService.createPart(request));
    }

    @PutMapping("/{id}")
    public SparePartSummaryDto update(@PathVariable Long id, @Valid @RequestBody SparePartRequest request) {
        return sparePartService.updatePart(id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        sparePartService.deletePart(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/metadata")
    public Map<String, Object> metadata() {
        List<Map<String, Object>> assets = sparePartService.listAssets().stream()
                .map(a -> Map.<String, Object>of("id", a.getId(), "code", a.getMachineCode(), "name", a.getMachineName()))
                .toList();
        List<Map<String, Object>> suppliers = sparePartService.listRawSuppliers().stream()
                .map(s -> Map.<String, Object>of("id", s.getId(), "code", s.getSupplierCode(), "name", s.getSupplierName()))
                .toList();
        return Map.of("assets", assets, "suppliers", suppliers);
    }

    @GetMapping("/export")
    public ResponseEntity<byte[]> export(@RequestParam(defaultValue = "xlsx") String format) throws IOException {
        if ("csv".equalsIgnoreCase(format)) {
            byte[] csv = reportService.exportReportCsv("INVENTORY_SUMMARY");
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=spare_parts_inventory.csv")
                    .contentType(MediaType.TEXT_PLAIN)
                    .body(csv);
        }
        byte[] xlsx = reportService.exportReportExcel("INVENTORY_SUMMARY");
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=spare_parts_inventory.xlsx")
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(xlsx);
    }
}
