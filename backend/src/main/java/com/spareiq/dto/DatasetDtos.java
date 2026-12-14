package com.spareiq.dto;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class DatasetDtos {

    public record ValidationError(String sheet, int rowNumber, String column, String message) {}

    public record DuplicateNotice(String sheet, int rowNumber, String identifier, String detail) {}

    public record DatasetValidationResponse(
            boolean valid,
            List<String> presentSheets,
            List<String> missingSheets,
            Map<String, Integer> rowCounts,
            List<ValidationError> errors,
            List<DuplicateNotice> duplicates,
            Map<String, List<Map<String, String>>> previewRows
    ) {}

    public record DatasetImportResponse(
            boolean success,
            String mode,
            String filename,
            int totalRecordsImported,
            Map<String, Integer> importedByEntity,
            List<ValidationError> errors,
            List<DuplicateNotice> duplicates,
            String message
    ) {}

    public record DatasetStatusResponse(
            boolean datasetLoaded,
            long partsCount,
            long assetsCount,
            long suppliersCount,
            long transactionsCount,
            long workOrdersCount,
            long demandHistoryCount,
            long purchaseOrdersCount,
            long keywordsCount,
            String lastImportedFile,
            String lastImportStatus,
            String lastImportedAt,
            List<ImportHistoryItem> history
    ) {}

    public record ImportHistoryItem(
            Long id,
            String filename,
            String uploadedBy,
            String status,
            Integer recordsImported,
            String importedAt
    ) {}
}
