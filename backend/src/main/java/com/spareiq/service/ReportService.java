package com.spareiq.service;

import com.spareiq.dto.AnalyticsDtos.*;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.*;

@Service
public class ReportService {

    private final SparePartService sparePartService;
    private final ForecastingService forecastingService;
    private final ShortageService shortageService;
    private final OverstockService overstockService;
    private final MaintenanceService maintenanceService;
    private final SupplierService supplierService;

    public ReportService(
            SparePartService sparePartService,
            ForecastingService forecastingService,
            ShortageService shortageService,
            OverstockService overstockService,
            MaintenanceService maintenanceService,
            SupplierService supplierService
    ) {
        this.sparePartService = sparePartService;
        this.forecastingService = forecastingService;
        this.shortageService = shortageService;
        this.overstockService = overstockService;
        this.maintenanceService = maintenanceService;
        this.supplierService = supplierService;
    }

    public Map<String, Object> generateReport(String reportType) {
        String type = reportType != null ? reportType.trim().toUpperCase() : "INVENTORY_SUMMARY";
        List<String> columns;
        List<Map<String, Object>> rows = new ArrayList<>();
        String title;

        switch (type) {
            case "DEMAND_FORECAST" -> {
                title = "Spare Parts Demand Forecast Report";
                columns = List.of("Part Code", "Part Name", "Category", "Available Stock", "Hist Avg/Mo", "Next Month Forecast", "Next 3M Forecast", "Trend", "Confidence");
                for (PartForecastDto f : forecastingService.getForecastSummary().allPartForecasts()) {
                    rows.add(row(columns, f.partCode(), f.partName(), f.category(), f.availableStock(),
                            f.historicalAvgMonthly(), f.nextMonthPredicted(), f.next3MonthsPredicted(),
                            f.trendDirection(), f.confidenceLevel()));
                }
            }
            case "SHORTAGE_RISK" -> {
                title = "Shortage Risk & Replenishment Report";
                columns = List.of("Part Code", "Part Name", "Available", "Reorder Point", "Predicted Demand", "Lead Time (d)", "Days of Supply", "Risk", "Reorder Qty", "Est Cost");
                for (ShortageItemDto s : shortageService.getShortageSummary("ALL").items()) {
                    rows.add(row(columns, s.partCode(), s.partName(), s.availableStock(), s.reorderPoint(),
                            s.predictedMonthlyDemand(), s.leadTimeDays(), s.daysOfSupply(), s.stockoutRisk(),
                            s.recommendedReorderQty(), s.estimatedReorderCost()));
                }
            }
            case "OVERSTOCK_ANALYSIS" -> {
                title = "Overstock & Dead Stock Analysis Report";
                columns = List.of("Part Code", "Part Name", "Available", "Monthly Demand", "Months Supply", "Excess Qty", "Excess Value", "Annual Savings", "Classification");
                for (OverstockItemDto o : overstockService.getOverstockSummary().items()) {
                    rows.add(row(columns, o.partCode(), o.partName(), o.availableStock(), o.avgMonthlyConsumption(),
                            o.monthsOfSupply(), o.excessQuantity(), o.excessInventoryValue(), o.estimatedAnnualSavings(), o.classification()));
                }
            }
            case "MAINTENANCE_PERFORMANCE" -> {
                title = "Maintenance Performance & Work Order Report";
                columns = List.of("WO Code", "Machine", "Part", "Priority", "Status", "Scheduled", "Completed", "Downtime (h)", "Est Cost", "Actual Cost");
                for (WorkOrderDto w : maintenanceService.getMaintenanceSummary().workOrders()) {
                    rows.add(row(columns, w.workOrderCode(), w.machineName(), w.partName() != null ? w.partName() : "-",
                            w.priority(), w.status(), w.scheduledDate(), w.completedDate() != null ? w.completedDate() : "-",
                            w.downtimeHours(), w.estimatedCost(), w.actualCost() != null ? w.actualCost() : "-"));
                }
            }
            case "SUPPLIER_PERFORMANCE" -> {
                title = "Supplier Lead-Time & Delivery Performance Report";
                columns = List.of("Supplier Code", "Supplier Name", "Location", "Est Lead Time (d)", "Recorded On-Time %", "Evaluated POs", "Delayed POs", "Quality Rating", "Preferred");
                for (SupplierSummaryDto s : supplierService.getSupplierPerformance().suppliers()) {
                    rows.add(row(columns, s.supplierCode(), s.supplierName(), s.location(), s.estimatedLeadTimeDays(),
                            s.recordedOnTimeDeliveryRate() != null ? s.recordedOnTimeDeliveryRate() + "%" : "No PO Data",
                            s.totalRecordedPos(), s.delayedPoCount(), s.qualityRating(), s.preferredSupplier() ? "Yes" : "No"));
                }
            }
            case "INVENTORY_VALUATION" -> {
                title = "Spare Parts Inventory Valuation Report";
                columns = List.of("Part Code", "Part Name", "Category", "Current Stock", "Unit Cost", "Total Value", "Status");
                for (SparePartSummaryDto p : sparePartService.listParts(null, null, null, "value", "desc")) {
                    rows.add(row(columns, p.partCode(), p.partName(), p.category(), p.currentStock(), p.unitCost(), p.totalValue(), p.status()));
                }
            }
            case "OPERATIONAL_RISK" -> {
                title = "Manufacturing Operational Risk Report";
                columns = List.of("Machine Code", "Machine Name", "Category", "Criticality", "Rule-Based Risk Score", "Priority", "Failures", "Downtime (h)", "Part Shortage");
                for (MachineRiskDto m : maintenanceService.getMachinePriorities()) {
                    rows.add(row(columns, m.machineCode(), m.machineName(), m.machineCategory(), m.assetCriticality(),
                            m.ruleBasedRiskScore(), m.maintenancePriority(), m.failureHistoryCount(), m.downtimeHours(), m.hasPartShortage() ? "YES" : "NO"));
                }
            }
            default -> {
                title = "Inventory Summary Report";
                columns = List.of("Part Code", "Part Number", "Part Name", "Category", "Current", "Reserved", "Available", "Min", "Safety", "Unit Cost", "Monthly Demand", "Risk", "Status");
                for (SparePartSummaryDto p : sparePartService.listParts(null, null, null, "partCode", "asc")) {
                    rows.add(row(columns, p.partCode(), p.partNumber(), p.partName(), p.category(),
                            p.currentStock(), p.reservedStock(), p.availableStock(), p.minimumStock(), p.safetyStock(),
                            p.unitCost(), p.monthlyDemand(), p.stockoutRisk(), p.status()));
                }
            }
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("reportType", type);
        result.put("title", title);
        result.put("columns", columns);
        result.put("rows", rows);
        result.put("totalRows", rows.size());
        return result;
    }

    @SuppressWarnings("unchecked")
    public byte[] exportReportExcel(String reportType) throws IOException {
        Map<String, Object> report = generateReport(reportType);
        List<String> columns = (List<String>) report.get("columns");
        List<Map<String, Object>> rows = (List<Map<String, Object>>) report.get("rows");

        try (Workbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet("Report");
            CellStyle headerStyle = wb.createCellStyle();
            Font font = wb.createFont();
            font.setBold(true);
            headerStyle.setFont(font);

            Row header = sheet.createRow(0);
            for (int i = 0; i < columns.size(); i++) {
                Cell cell = header.createCell(i);
                cell.setCellValue(columns.get(i));
                cell.setCellStyle(headerStyle);
            }
            for (int r = 0; r < rows.size(); r++) {
                Row row = sheet.createRow(r + 1);
                Map<String, Object> map = rows.get(r);
                for (int c = 0; c < columns.size(); c++) {
                    Object val = map.get(columns.get(c));
                    Cell cell = row.createCell(c);
                    if (val instanceof Number n) {
                        cell.setCellValue(n.doubleValue());
                    } else {
                        cell.setCellValue(val != null ? val.toString() : "");
                    }
                }
            }
            wb.write(out);
            return out.toByteArray();
        }
    }

    @SuppressWarnings("unchecked")
    public byte[] exportReportCsv(String reportType) {
        Map<String, Object> report = generateReport(reportType);
        List<String> columns = (List<String>) report.get("columns");
        List<Map<String, Object>> rows = (List<Map<String, Object>>) report.get("rows");

        StringBuilder sb = new StringBuilder();
        sb.append(String.join(",", columns.stream().map(this::csvEscape).toList())).append("\n");
        for (Map<String, Object> r : rows) {
            List<String> vals = columns.stream().map(c -> csvEscape(r.get(c) != null ? r.get(c).toString() : "")).toList();
            sb.append(String.join(",", vals)).append("\n");
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private String csvEscape(String v) {
        if (v.contains(",") || v.contains("\"") || v.contains("\n")) {
            return "\"" + v.replace("\"", "\"\"") + "\"";
        }
        return v;
    }

    private Map<String, Object> row(List<String> cols, Object... values) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i < cols.size(); i++) {
            m.put(cols.get(i), i < values.length ? values[i] : "");
        }
        return m;
    }
}
