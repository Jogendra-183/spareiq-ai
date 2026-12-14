package com.spareiq.controller;

import com.spareiq.service.ReportService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.Map;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping("/{type}")
    public Map<String, Object> getReport(@PathVariable String type) {
        return reportService.generateReport(type);
    }

    @GetMapping("/{type}/export")
    public ResponseEntity<byte[]> exportReport(
            @PathVariable String type,
            @RequestParam(defaultValue = "xlsx") String format
    ) throws IOException {
        String slug = type.toLowerCase();
        if ("csv".equalsIgnoreCase(format)) {
            byte[] csv = reportService.exportReportCsv(type);
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=" + slug + ".csv")
                    .contentType(MediaType.TEXT_PLAIN)
                    .body(csv);
        }
        byte[] xlsx = reportService.exportReportExcel(type);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=" + slug + ".xlsx")
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(xlsx);
    }
}
