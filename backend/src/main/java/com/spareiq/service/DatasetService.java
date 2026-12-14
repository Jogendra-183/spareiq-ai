package com.spareiq.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.spareiq.config.AppProperties;
import com.spareiq.dto.DatasetDtos.*;
import com.spareiq.entity.*;
import com.spareiq.entity.enums.*;
import com.spareiq.exception.BadRequestException;
import com.spareiq.repository.*;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class DatasetService {

    public static final List<String> REQUIRED_SHEETS = List.of(
            "parts_master",
            "asset_master",
            "supplier_master",
            "inventory_transactions",
            "maintenance_work_orders",
            "demand_history",
            "keyword_dictionary"
    );

    private static final Map<String, List<String>> MANDATORY_COLUMNS = Map.of(
            "supplier_master", List.of("supplier_code", "supplier_name"),
            "asset_master", List.of("machine_code", "machine_name", "machine_category"),
            "parts_master", List.of("part_code", "part_number", "part_name", "category", "current_stock", "unit_cost"),
            "inventory_transactions", List.of("transaction_code", "part_code", "transaction_type", "quantity", "transaction_date"),
            "maintenance_work_orders", List.of("work_order_code", "machine_code", "title", "priority", "status", "scheduled_date"),
            "demand_history", List.of("part_code", "period_date", "actual_quantity"),
            "keyword_dictionary", List.of("keyword", "category")
    );

    private final SupplierRepository supplierRepository;
    private final AssetRepository assetRepository;
    private final SparePartRepository sparePartRepository;
    private final InventoryTransactionRepository transactionRepository;
    private final MaintenanceWorkOrderRepository workOrderRepository;
    private final DemandHistoryRepository demandHistoryRepository;
    private final KeywordDictionaryRepository keywordRepository;
    private final PurchaseOrderRepository purchaseOrderRepository;
    private final AiRecommendationRepository recommendationRepository;
    private final DatasetImportLogRepository importLogRepository;
    private final SampleWorkbookBuilder sampleWorkbookBuilder;
    private final AppProperties appProperties;
    private final ObjectMapper objectMapper;

    private DatasetValidationResponse lastValidationResult;

    public DatasetService(
            SupplierRepository supplierRepository,
            AssetRepository assetRepository,
            SparePartRepository sparePartRepository,
            InventoryTransactionRepository transactionRepository,
            MaintenanceWorkOrderRepository workOrderRepository,
            DemandHistoryRepository demandHistoryRepository,
            KeywordDictionaryRepository keywordRepository,
            PurchaseOrderRepository purchaseOrderRepository,
            AiRecommendationRepository recommendationRepository,
            DatasetImportLogRepository importLogRepository,
            SampleWorkbookBuilder sampleWorkbookBuilder,
            AppProperties appProperties,
            ObjectMapper objectMapper
    ) {
        this.supplierRepository = supplierRepository;
        this.assetRepository = assetRepository;
        this.sparePartRepository = sparePartRepository;
        this.transactionRepository = transactionRepository;
        this.workOrderRepository = workOrderRepository;
        this.demandHistoryRepository = demandHistoryRepository;
        this.keywordRepository = keywordRepository;
        this.purchaseOrderRepository = purchaseOrderRepository;
        this.recommendationRepository = recommendationRepository;
        this.importLogRepository = importLogRepository;
        this.sampleWorkbookBuilder = sampleWorkbookBuilder;
        this.appProperties = appProperties;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public void seedInitialDatasetIfEmpty() {
        if (!appProperties.getDataset().isAutoSeed() || sparePartRepository.count() > 0) {
            return;
        }
        try {
            Path samplePath = Path.of(appProperties.getDataset().getSamplePath()).normalize();
            sampleWorkbookBuilder.ensureSampleWorkbookOnDisk(samplePath);
            byte[] bytes = Files.readAllBytes(samplePath);
            importWorkbook(bytes, samplePath.getFileName().toString(), "REFRESH", "system-seed");
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to seed initial manufacturing dataset: " + ex.getMessage(), ex);
        }
    }

    @Transactional
    public DatasetImportResponse refreshSampleDataset(String username) {
        try {
            Path samplePath = Path.of(appProperties.getDataset().getSamplePath()).normalize();
            if (!Files.exists(samplePath)) {
                sampleWorkbookBuilder.ensureSampleWorkbookOnDisk(samplePath);
            }
            byte[] bytes = Files.readAllBytes(samplePath);
            return importWorkbook(bytes, samplePath.getFileName().toString(), "REFRESH", username);
        } catch (IOException ex) {
            throw new BadRequestException("Failed to load sample dataset workbook: " + ex.getMessage());
        }
    }

    public byte[] getSampleWorkbookBytes() {
        try {
            Path samplePath = Path.of(appProperties.getDataset().getSamplePath()).normalize();
            if (Files.exists(samplePath)) {
                return Files.readAllBytes(samplePath);
            }
            return sampleWorkbookBuilder.buildSampleWorkbookBytes();
        } catch (IOException ex) {
            throw new BadRequestException("Failed to generate sample workbook: " + ex.getMessage());
        }
    }

    public DatasetValidationResponse validateWorkbook(byte[] bytes) {
        DatasetValidationResponse result = parseAndValidate(bytes);
        this.lastValidationResult = result;
        return result;
    }

    public DatasetValidationResponse getLastValidation() {
        if (lastValidationResult != null) {
            return lastValidationResult;
        }
        return new DatasetValidationResponse(
                true,
                REQUIRED_SHEETS,
                List.of(),
                Map.of(
                        "parts_master", (int) sparePartRepository.count(),
                        "asset_master", (int) assetRepository.count(),
                        "supplier_master", (int) supplierRepository.count(),
                        "inventory_transactions", (int) transactionRepository.count(),
                        "maintenance_work_orders", (int) workOrderRepository.count(),
                        "demand_history", (int) demandHistoryRepository.count(),
                        "keyword_dictionary", (int) keywordRepository.count()
                ),
                List.of(),
                List.of(),
                Map.of()
        );
    }

    public DatasetStatusResponse getStatus() {
        List<DatasetImportLog> logs = importLogRepository.findAllByOrderByImportedAtDesc();
        DatasetImportLog latest = logs.isEmpty() ? null : logs.get(0);
        List<ImportHistoryItem> history = logs.stream()
                .limit(10)
                .map(l -> new ImportHistoryItem(
                        l.getId(),
                        l.getFilename(),
                        l.getUploadedBy(),
                        l.getStatus(),
                        l.getRecordsImported(),
                        l.getImportedAt().toString()
                ))
                .toList();

        return new DatasetStatusResponse(
                sparePartRepository.count() > 0,
                sparePartRepository.count(),
                assetRepository.count(),
                supplierRepository.count(),
                transactionRepository.count(),
                workOrderRepository.count(),
                demandHistoryRepository.count(),
                purchaseOrderRepository.count(),
                keywordRepository.count(),
                latest != null ? latest.getFilename() : null,
                latest != null ? latest.getStatus() : "NONE",
                latest != null ? latest.getImportedAt().toString() : null,
                history
        );
    }

    @Transactional
    public DatasetImportResponse importWorkbook(byte[] bytes, String filename, String mode, String username) {
        DatasetValidationResponse validation = validateWorkbook(bytes);
        if (!validation.valid()) {
            saveImportLog(filename, username, "FAILED", 0, Map.of(), validation.errors());
            return new DatasetImportResponse(
                    false,
                    mode,
                    filename,
                    0,
                    Map.of(),
                    validation.errors(),
                    validation.duplicates(),
                    "Dataset validation failed. Please resolve missing sheets, columns, or row errors."
            );
        }

        boolean isRefresh = "REFRESH".equalsIgnoreCase(mode);
        if (isRefresh) {
            clearDatasetTables();
        }

        Map<String, Integer> counts = new LinkedHashMap<>();
        try (InputStream is = new ByteArrayInputStream(bytes); Workbook wb = new XSSFWorkbook(is)) {
            Map<String, Supplier> supplierMap = importSuppliers(wb.getSheet("supplier_master"), counts);
            Map<String, Asset> assetMap = importAssets(wb.getSheet("asset_master"), counts);
            Map<String, SparePart> partMap = importParts(wb.getSheet("parts_master"), supplierMap, assetMap, counts);
            importDemandHistory(wb.getSheet("demand_history"), partMap, assetMap, counts);
            importTransactions(wb.getSheet("inventory_transactions"), partMap, assetMap, counts);
            importWorkOrders(wb.getSheet("maintenance_work_orders"), partMap, assetMap, counts);
            importKeywords(wb.getSheet("keyword_dictionary"), counts);
            if (wb.getSheet("purchase_orders") != null) {
                importPurchaseOrders(wb.getSheet("purchase_orders"), supplierMap, partMap, counts);
            }
            recomputeSupplierOnTimeRates();
            recomputePartMonthlyDemand(partMap.values());
        } catch (Exception ex) {
            throw new BadRequestException("Error importing Excel workbook: " + ex.getMessage());
        }

        int total = counts.values().stream().mapToInt(Integer::intValue).sum();
        saveImportLog(filename, username, "SUCCESS", total, counts, validation.duplicates());

        return new DatasetImportResponse(
                true,
                isRefresh ? "REFRESH" : "MERGE",
                filename,
                total,
                counts,
                validation.errors(),
                validation.duplicates(),
                "Imported " + total + " records successfully across " + counts.size() + " tables."
        );
    }

    private void clearDatasetTables() {
        recommendationRepository.deleteAllInBatch();
        purchaseOrderRepository.deleteAll();
        transactionRepository.deleteAllInBatch();
        workOrderRepository.deleteAllInBatch();
        demandHistoryRepository.deleteAllInBatch();
        sparePartRepository.deleteAllInBatch();
        assetRepository.deleteAllInBatch();
        supplierRepository.deleteAllInBatch();
        keywordRepository.deleteAllInBatch();
    }

    private DatasetValidationResponse parseAndValidate(byte[] bytes) {
        List<String> presentSheets = new ArrayList<>();
        List<String> missingSheets = new ArrayList<>();
        Map<String, Integer> rowCounts = new LinkedHashMap<>();
        List<ValidationError> errors = new ArrayList<>();
        List<DuplicateNotice> duplicates = new ArrayList<>();
        Map<String, List<Map<String, String>>> previewRows = new LinkedHashMap<>();

        try (InputStream is = new ByteArrayInputStream(bytes); Workbook wb = new XSSFWorkbook(is)) {
            for (int i = 0; i < wb.getNumberOfSheets(); i++) {
                presentSheets.add(wb.getSheetName(i));
            }
            for (String required : REQUIRED_SHEETS) {
                if (wb.getSheet(required) == null) {
                    missingSheets.add(required);
                    errors.add(new ValidationError(required, 0, "", "Missing mandatory worksheet: " + required));
                }
            }

            DataFormatter fmt = new DataFormatter();
            for (String sheetName : presentSheets) {
                Sheet sheet = wb.getSheet(sheetName);
                List<Map<String, String>> rows = readSheetRows(sheet, fmt);
                rowCounts.put(sheetName, rows.size());
                previewRows.put(sheetName, rows.stream().limit(15).toList());

                List<String> requiredCols = MANDATORY_COLUMNS.get(sheetName);
                if (requiredCols != null) {
                    Set<String> headers = getHeaders(sheet, fmt);
                    for (String col : requiredCols) {
                        if (!headers.contains(col)) {
                            errors.add(new ValidationError(sheetName, 1, col, "Missing mandatory column: " + col));
                        }
                    }
                    validateAndDetectDuplicates(sheetName, rows, requiredCols, errors, duplicates);
                }
            }
        } catch (Exception ex) {
            errors.add(new ValidationError("workbook", 0, "", "Unable to read Excel workbook: " + ex.getMessage()));
        }

        boolean valid = missingSheets.isEmpty() && errors.isEmpty();
        return new DatasetValidationResponse(valid, presentSheets, missingSheets, rowCounts, errors, duplicates, previewRows);
    }

    private void validateAndDetectDuplicates(
            String sheetName,
            List<Map<String, String>> rows,
            List<String> requiredCols,
            List<ValidationError> errors,
            List<DuplicateNotice> duplicates
    ) {
        Set<String> seenKeys = new HashSet<>();
        for (int i = 0; i < rows.size(); i++) {
            Map<String, String> row = rows.get(i);
            int excelRow = i + 2;
            for (String col : requiredCols) {
                if (row.getOrDefault(col, "").isBlank()) {
                    errors.add(new ValidationError(sheetName, excelRow, col, "Missing required value for " + col));
                }
            }
            String key = switch (sheetName) {
                case "parts_master" -> row.getOrDefault("part_code", "");
                case "asset_master" -> row.getOrDefault("machine_code", "");
                case "supplier_master" -> row.getOrDefault("supplier_code", "");
                case "inventory_transactions" -> row.getOrDefault("transaction_code", "");
                case "maintenance_work_orders" -> row.getOrDefault("work_order_code", "");
                case "demand_history" -> row.getOrDefault("part_code", "") + "|" + row.getOrDefault("period_date", "") + "|" + row.getOrDefault("granularity", "MONTHLY");
                case "keyword_dictionary" -> row.getOrDefault("keyword", "").toLowerCase();
                default -> "";
            };
            if (!key.isBlank() && !seenKeys.add(key)) {
                duplicates.add(new DuplicateNotice(sheetName, excelRow, key, "Duplicate key in uploaded worksheet (will update/deduplicate on import)"));
            }
        }
    }

    private Map<String, Supplier> importSuppliers(Sheet sheet, Map<String, Integer> counts) {
        DataFormatter fmt = new DataFormatter();
        Map<String, Supplier> map = new LinkedHashMap<>();
        supplierRepository.findAll().forEach(s -> map.put(s.getSupplierCode(), s));
        int count = 0;
        for (Map<String, String> row : readSheetRows(sheet, fmt)) {
            String code = row.getOrDefault("supplier_code", "").trim();
            if (code.isBlank()) continue;
            Supplier s = map.getOrDefault(code, new Supplier());
            s.setSupplierCode(code);
            s.setSupplierName(row.getOrDefault("supplier_name", code));
            s.setLocation(row.getOrDefault("location", ""));
            s.setContactName(row.getOrDefault("contact_name", ""));
            s.setContactEmail(row.getOrDefault("contact_email", ""));
            s.setContactPhone(row.getOrDefault("contact_phone", ""));
            s.setAvgLeadTimeDays(parseInt(row.get("avg_lead_time_days"), 14));
            s.setQualityRating(parseDouble(row.get("quality_rating"), 4.2));
            s.setPaymentTerms(row.getOrDefault("payment_terms", "Net 30"));
            s.setPreferredSupplier(Boolean.parseBoolean(row.getOrDefault("preferred_supplier", "false")));
            if (!row.getOrDefault("on_time_delivery_rate", "").isBlank()) {
                s.setOnTimeDeliveryRate(parseDouble(row.get("on_time_delivery_rate"), null));
            }
            s = supplierRepository.save(s);
            map.put(code, s);
            count++;
        }
        counts.put("suppliers", count);
        return map;
    }

    private Map<String, Asset> importAssets(Sheet sheet, Map<String, Integer> counts) {
        DataFormatter fmt = new DataFormatter();
        Map<String, Asset> map = new LinkedHashMap<>();
        assetRepository.findAll().forEach(a -> map.put(a.getMachineCode(), a));
        int count = 0;
        for (Map<String, String> row : readSheetRows(sheet, fmt)) {
            String code = row.getOrDefault("machine_code", "").trim();
            if (code.isBlank()) continue;
            Asset a = map.getOrDefault(code, new Asset());
            a.setMachineCode(code);
            a.setMachineName(row.getOrDefault("machine_name", code));
            a.setMachineCategory(row.getOrDefault("machine_category", "General"));
            a.setPlantLocation(row.getOrDefault("plant_location", ""));
            a.setManufacturer(row.getOrDefault("manufacturer", ""));
            a.setAssetCriticality(parseEnum(CriticalityLevel.class, row.get("asset_criticality"), CriticalityLevel.MEDIUM));
            a.setFailureHistoryCount(parseInt(row.get("failure_history_count"), 0));
            a.setLastMaintenanceDate(parseDate(row.get("last_maintenance_date")));
            a.setNextPlannedMaintenance(parseDate(row.get("next_planned_maintenance")));
            a.setDowntimeHours(parseDouble(row.get("downtime_hours"), 0.0));
            a.setPrimaryFailureMode(row.getOrDefault("primary_failure_mode", ""));
            a.setOperationalStatus(parseEnum(AssetOperationalStatus.class, row.get("operational_status"), AssetOperationalStatus.OPERATIONAL));
            a = assetRepository.save(a);
            map.put(code, a);
            count++;
        }
        counts.put("assets", count);
        return map;
    }

    private Map<String, SparePart> importParts(
            Sheet sheet,
            Map<String, Supplier> supplierMap,
            Map<String, Asset> assetMap,
            Map<String, Integer> counts
    ) {
        DataFormatter fmt = new DataFormatter();
        Map<String, SparePart> map = new LinkedHashMap<>();
        sparePartRepository.findAll().forEach(p -> map.put(p.getPartCode(), p));
        int count = 0;
        for (Map<String, String> row : readSheetRows(sheet, fmt)) {
            String code = row.getOrDefault("part_code", "").trim();
            if (code.isBlank()) continue;
            SparePart p = map.getOrDefault(code, new SparePart());
            p.setPartCode(code);
            p.setPartNumber(row.getOrDefault("part_number", code));
            p.setPartName(row.getOrDefault("part_name", code));
            p.setCategory(row.getOrDefault("category", "General"));
            p.setManufacturer(row.getOrDefault("manufacturer", "OEM"));
            String machineCode = row.getOrDefault("compatible_machine_code", "").trim();
            Asset asset = assetMap.get(machineCode);
            p.setCompatibleAsset(asset);
            p.setCompatibleMachineNames(asset != null ? asset.getMachineName() : row.getOrDefault("compatible_machine_names", ""));
            String supplierCode = row.getOrDefault("supplier_code", "").trim();
            Supplier sup = supplierMap.get(supplierCode);
            p.setSupplier(sup);
            p.setCurrentStock(parseInt(row.get("current_stock"), 0));
            p.setReservedStock(parseInt(row.get("reserved_stock"), 0));
            p.setMinimumStock(parseInt(row.get("minimum_stock"), 5));
            p.setSafetyStock(parseInt(row.get("safety_stock"), 3));
            p.setUnitCost(parseDecimal(row.get("unit_cost"), BigDecimal.ZERO));
            p.setMonthlyDemand(parseDouble(row.get("monthly_demand"), 0.0));
            p.setLeadTimeDays(parseInt(row.get("lead_time_days"), sup != null ? sup.getAvgLeadTimeDays() : 10));
            p.setCriticality(parseEnum(CriticalityLevel.class, row.get("criticality"), CriticalityLevel.MEDIUM));
            p.setStorageLocation(row.getOrDefault("storage_location", ""));
            p.setUnitOfMeasure(row.getOrDefault("unit_of_measure", "PCS"));
            p.setLastConsumptionDate(parseDate(row.get("last_consumption_date")));
            p.setUpdatedAt(LocalDateTime.now());
            p = sparePartRepository.save(p);
            map.put(code, p);
            count++;
        }
        counts.put("spare_parts", count);
        return map;
    }

    private void importDemandHistory(
            Sheet sheet,
            Map<String, SparePart> partMap,
            Map<String, Asset> assetMap,
            Map<String, Integer> counts
    ) {
        DataFormatter fmt = new DataFormatter();
        int count = 0;
        Set<String> seen = new HashSet<>();
        for (Map<String, String> row : readSheetRows(sheet, fmt)) {
            String partCode = row.getOrDefault("part_code", "").trim();
            SparePart part = partMap.get(partCode);
            LocalDate periodDate = parseDate(row.get("period_date"));
            if (part == null || periodDate == null) continue;
            DemandGranularity granularity = parseEnum(DemandGranularity.class, row.get("granularity"), DemandGranularity.MONTHLY);
            String dedupKey = part.getId() + "|" + periodDate + "|" + granularity;
            if (!seen.add(dedupKey)) continue;
            if (granularity == DemandGranularity.MONTHLY && demandHistoryRepository.existsBySparePartIdAndPeriodDate(part.getId(), periodDate)) {
                continue;
            }
            DemandHistory dh = new DemandHistory();
            dh.setSparePart(part);
            dh.setAsset(assetMap.get(row.getOrDefault("machine_code", "").trim()));
            dh.setPeriodDate(periodDate);
            dh.setGranularity(granularity);
            dh.setActualQuantity(parseDouble(row.get("actual_quantity"), 0.0));
            dh.setNotes(row.getOrDefault("notes", ""));
            demandHistoryRepository.save(dh);
            count++;
        }
        counts.put("demand_history", count);
    }

    private void importTransactions(
            Sheet sheet,
            Map<String, SparePart> partMap,
            Map<String, Asset> assetMap,
            Map<String, Integer> counts
    ) {
        DataFormatter fmt = new DataFormatter();
        int count = 0;
        for (Map<String, String> row : readSheetRows(sheet, fmt)) {
            String code = row.getOrDefault("transaction_code", "").trim();
            String partCode = row.getOrDefault("part_code", "").trim();
            SparePart part = partMap.get(partCode);
            if (code.isBlank() || part == null) continue;
            InventoryTransaction tx = transactionRepository.findByTransactionCode(code).orElseGet(InventoryTransaction::new);
            tx.setTransactionCode(code);
            tx.setSparePart(part);
            tx.setAsset(assetMap.get(row.getOrDefault("machine_code", "").trim()));
            tx.setTransactionType(parseEnum(TransactionType.class, row.get("transaction_type"), TransactionType.ISSUE));
            tx.setQuantity(parseInt(row.get("quantity"), 0));
            tx.setUnitCost(parseDecimal(row.get("unit_cost"), part.getUnitCost()));
            tx.setTransactionDate(parseDateTime(row.get("transaction_date")));
            tx.setReferenceNo(row.getOrDefault("reference_no", ""));
            tx.setNotes(row.getOrDefault("notes", ""));
            transactionRepository.save(tx);
            count++;
        }
        counts.put("inventory_transactions", count);
    }

    private void importWorkOrders(
            Sheet sheet,
            Map<String, SparePart> partMap,
            Map<String, Asset> assetMap,
            Map<String, Integer> counts
    ) {
        DataFormatter fmt = new DataFormatter();
        int count = 0;
        for (Map<String, String> row : readSheetRows(sheet, fmt)) {
            String code = row.getOrDefault("work_order_code", "").trim();
            Asset asset = assetMap.get(row.getOrDefault("machine_code", "").trim());
            if (code.isBlank() || asset == null) continue;
            MaintenanceWorkOrder wo = workOrderRepository.findByWorkOrderCode(code).orElseGet(MaintenanceWorkOrder::new);
            wo.setWorkOrderCode(code);
            wo.setAsset(asset);
            wo.setSparePart(partMap.get(row.getOrDefault("part_code", "").trim()));
            wo.setRequiredPartQty(parseInt(row.get("required_part_qty"), 1));
            wo.setTitle(row.getOrDefault("title", code));
            wo.setDescription(row.getOrDefault("description", ""));
            wo.setFailureMode(row.getOrDefault("failure_mode", ""));
            wo.setMaintenanceType(row.getOrDefault("maintenance_type", "PREVENTIVE"));
            wo.setPriority(parseEnum(MaintenancePriority.class, row.get("priority"), MaintenancePriority.MEDIUM));
            wo.setStatus(parseEnum(WorkOrderStatus.class, row.get("status"), WorkOrderStatus.SCHEDULED));
            LocalDate sched = parseDate(row.get("scheduled_date"));
            wo.setScheduledDate(sched != null ? sched : LocalDate.now());
            wo.setCompletedDate(parseDate(row.get("completed_date")));
            wo.setDowntimeHours(parseDouble(row.get("downtime_hours"), 0.0));
            wo.setEstimatedCost(parseDecimal(row.get("estimated_cost"), BigDecimal.ZERO));
            String actualCostStr = row.getOrDefault("actual_cost", "").trim();
            wo.setActualCost(actualCostStr.isBlank() ? null : parseDecimal(actualCostStr, null));
            wo.setAssignedTechnician(row.getOrDefault("assigned_technician", ""));
            workOrderRepository.save(wo);
            count++;
        }
        counts.put("maintenance_work_orders", count);
    }

    private void importKeywords(Sheet sheet, Map<String, Integer> counts) {
        DataFormatter fmt = new DataFormatter();
        int count = 0;
        for (Map<String, String> row : readSheetRows(sheet, fmt)) {
            String kw = row.getOrDefault("keyword", "").trim();
            if (kw.isBlank()) continue;
            KeywordDictionary entry = keywordRepository.findByKeywordIgnoreCase(kw).orElseGet(KeywordDictionary::new);
            entry.setKeyword(kw);
            entry.setCategory(row.getOrDefault("category", "General"));
            entry.setMappedEntityType(row.getOrDefault("mapped_entity_type", ""));
            entry.setMappedCode(row.getOrDefault("mapped_code", ""));
            entry.setSynonyms(row.getOrDefault("synonyms", ""));
            entry.setDescription(row.getOrDefault("description", ""));
            keywordRepository.save(entry);
            count++;
        }
        counts.put("keyword_dictionary", count);
    }

    private void importPurchaseOrders(
            Sheet sheet,
            Map<String, Supplier> supplierMap,
            Map<String, SparePart> partMap,
            Map<String, Integer> counts
    ) {
        DataFormatter fmt = new DataFormatter();
        int count = 0;
        for (Map<String, String> row : readSheetRows(sheet, fmt)) {
            String poNum = row.getOrDefault("po_number", "").trim();
            Supplier supplier = supplierMap.get(row.getOrDefault("supplier_code", "").trim());
            SparePart part = partMap.get(row.getOrDefault("part_code", "").trim());
            if (poNum.isBlank() || supplier == null || part == null) continue;

            PurchaseOrder po = purchaseOrderRepository.findByPoNumber(poNum).orElseGet(PurchaseOrder::new);
            po.setPoNumber(poNum);
            po.setSupplier(supplier);
            LocalDate orderDate = parseDate(row.get("order_date"));
            LocalDate promised = parseDate(row.get("promised_delivery_date"));
            LocalDate actual = parseDate(row.get("actual_delivery_date"));
            po.setOrderDate(orderDate != null ? orderDate : LocalDate.now());
            po.setPromisedDeliveryDate(promised != null ? promised : LocalDate.now().plusDays(10));
            po.setActualDeliveryDate(actual);
            po.setStatus(parseEnum(PurchaseOrderStatus.class, row.get("status"), PurchaseOrderStatus.ORDERED));

            int qty = parseInt(row.get("ordered_quantity"), 1);
            int recQty = parseInt(row.get("received_quantity"), 0);
            BigDecimal cost = parseDecimal(row.get("unit_cost"), part.getUnitCost());
            po.setTotalAmount(cost.multiply(BigDecimal.valueOf(qty)));

            if (po.getItems().isEmpty()) {
                PurchaseOrderItem item = new PurchaseOrderItem();
                item.setPurchaseOrder(po);
                item.setSparePart(part);
                item.setOrderedQuantity(qty);
                item.setReceivedQuantity(recQty);
                item.setUnitCost(cost);
                po.getItems().add(item);
            }
            purchaseOrderRepository.save(po);
            count++;
        }
        counts.put("purchase_orders", count);
    }

    private void recomputeSupplierOnTimeRates() {
        List<PurchaseOrder> allPos = purchaseOrderRepository.findAllWithRelations();
        Map<Long, List<PurchaseOrder>> bySupplier = new HashMap<>();
        for (PurchaseOrder po : allPos) {
            if (po.getPromisedDeliveryDate() != null &&
                    (po.getActualDeliveryDate() != null || po.getStatus() == PurchaseOrderStatus.DELAYED || po.getStatus() == PurchaseOrderStatus.DELIVERED)) {
                bySupplier.computeIfAbsent(po.getSupplier().getId(), k -> new ArrayList<>()).add(po);
            }
        }
        for (Supplier supplier : supplierRepository.findAll()) {
            List<PurchaseOrder> evaluated = bySupplier.get(supplier.getId());
            if (evaluated != null && !evaluated.isEmpty()) {
                long onTime = evaluated.stream().filter(po -> {
                    if (po.getActualDeliveryDate() != null) {
                        return !po.getActualDeliveryDate().isAfter(po.getPromisedDeliveryDate());
                    }
                    return po.getStatus() == PurchaseOrderStatus.DELIVERED;
                }).count();
                supplier.setOnTimeDeliveryRate(Math.round((onTime * 1000.0) / evaluated.size()) / 10.0);
                supplierRepository.save(supplier);
            }
        }
    }

    private void recomputePartMonthlyDemand(Collection<SparePart> parts) {
        for (SparePart part : parts) {
            List<DemandHistory> monthly = demandHistoryRepository.findBySparePartIdOrderByPeriodDateAsc(part.getId())
                    .stream()
                    .filter(d -> d.getGranularity() == DemandGranularity.MONTHLY)
                    .toList();
            if (!monthly.isEmpty()) {
                int recentStart = Math.max(0, monthly.size() - 3);
                double avg = monthly.subList(recentStart, monthly.size()).stream()
                        .mapToDouble(DemandHistory::getActualQuantity)
                        .average()
                        .orElse(part.getMonthlyDemand());
                part.setMonthlyDemand(Math.round(avg * 10.0) / 10.0);
                sparePartRepository.save(part);
            }
        }
    }

    private void saveImportLog(String filename, String user, String status, int total, Object summary, Object warnings) {
        try {
            DatasetImportLog log = new DatasetImportLog();
            log.setFilename(filename != null ? filename : "upload.xlsx");
            log.setUploadedBy(user != null ? user : "system");
            log.setStatus(status);
            log.setRecordsImported(total);
            log.setSummaryJson(objectMapper.writeValueAsString(summary));
            log.setWarningsJson(objectMapper.writeValueAsString(warnings));
            log.setImportedAt(LocalDateTime.now());
            importLogRepository.save(log);
        } catch (Exception ignored) {
        }
    }

    private Set<String> getHeaders(Sheet sheet, DataFormatter fmt) {
        Set<String> headers = new LinkedHashSet<>();
        if (sheet == null || sheet.getRow(0) == null) return headers;
        Row headerRow = sheet.getRow(0);
        for (int c = 0; c < headerRow.getLastCellNum(); c++) {
            String h = fmt.formatCellValue(headerRow.getCell(c)).trim().toLowerCase();
            if (!h.isBlank()) headers.add(h);
        }
        return headers;
    }

    private List<Map<String, String>> readSheetRows(Sheet sheet, DataFormatter fmt) {
        List<Map<String, String>> result = new ArrayList<>();
        if (sheet == null || sheet.getRow(0) == null) return result;
        Row headerRow = sheet.getRow(0);
        List<String> headers = new ArrayList<>();
        for (int c = 0; c < headerRow.getLastCellNum(); c++) {
            headers.add(fmt.formatCellValue(headerRow.getCell(c)).trim().toLowerCase());
        }
        for (int r = 1; r <= sheet.getLastRowNum(); r++) {
            Row row = sheet.getRow(r);
            if (row == null) continue;
            Map<String, String> rowMap = new LinkedHashMap<>();
            boolean anyNonEmpty = false;
            for (int c = 0; c < headers.size(); c++) {
                String h = headers.get(c);
                if (h.isBlank()) continue;
                Cell cell = row.getCell(c);
                String val = cell != null ? fmt.formatCellValue(cell).trim() : "";
                if (!val.isBlank()) anyNonEmpty = true;
                rowMap.put(h, val);
            }
            if (anyNonEmpty) {
                result.add(rowMap);
            }
        }
        return result;
    }

    private Integer parseInt(String val, Integer fallback) {
        if (val == null || val.isBlank()) return fallback;
        try {
            return (int) Math.round(Double.parseDouble(val.trim()));
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private Double parseDouble(String val, Double fallback) {
        if (val == null || val.isBlank()) return fallback;
        try {
            return Double.parseDouble(val.trim());
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private BigDecimal parseDecimal(String val, BigDecimal fallback) {
        if (val == null || val.isBlank()) return fallback;
        try {
            return new BigDecimal(val.trim());
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private LocalDate parseDate(String val) {
        if (val == null || val.isBlank()) return null;
        try {
            return LocalDate.parse(val.trim().substring(0, Math.min(10, val.trim().length())));
        } catch (Exception e) {
            return null;
        }
    }

    private LocalDateTime parseDateTime(String val) {
        if (val == null || val.isBlank()) return LocalDateTime.now();
        String trimmed = val.trim();
        try {
            return LocalDateTime.parse(trimmed, DateTimeFormatter.ISO_LOCAL_DATE_TIME);
        } catch (Exception ignored) {
            LocalDate d = parseDate(trimmed);
            return d != null ? d.atStartOfDay() : LocalDateTime.now();
        }
    }

    private <E extends Enum<E>> E parseEnum(Class<E> enumType, String val, E fallback) {
        if (val == null || val.isBlank()) return fallback;
        try {
            return Enum.valueOf(enumType, val.trim().toUpperCase().replace(" ", "_"));
        } catch (IllegalArgumentException e) {
            return fallback;
        }
    }
}
