package com.spareiq.controller;

import com.spareiq.dto.DatasetDtos.*;
import com.spareiq.exception.BadRequestException;
import com.spareiq.service.DatasetService;
import com.spareiq.service.RecommendationService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

@RestController
@RequestMapping("/api/dataset")
public class DatasetController {

    private final DatasetService datasetService;
    private final RecommendationService recommendationService;

    public DatasetController(DatasetService datasetService, RecommendationService recommendationService) {
        this.datasetService = datasetService;
        this.recommendationService = recommendationService;
    }

    @PostMapping("/preview")
    public DatasetValidationResponse preview(@RequestParam("file") MultipartFile file) {
        return datasetService.validateWorkbook(readBytes(file));
    }

    @PostMapping("/upload")
    public DatasetImportResponse upload(
            @RequestParam("file") MultipartFile file,
            @RequestParam(defaultValue = "REFRESH") String mode,
            Authentication auth
    ) {
        String user = auth != null ? auth.getName() : "admin";
        DatasetImportResponse res = datasetService.importWorkbook(readBytes(file), file.getOriginalFilename(), mode, user);
        if (res.success()) {
            recommendationService.getRecommendations(true);
        }
        return res;
    }

    @PostMapping("/refresh-sample")
    public DatasetImportResponse refreshSample(Authentication auth) {
        String user = auth != null ? auth.getName() : "admin";
        DatasetImportResponse res = datasetService.refreshSampleDataset(user);
        if (res.success()) {
            recommendationService.getRecommendations(true);
        }
        return res;
    }

    @GetMapping("/status")
    public DatasetStatusResponse status() {
        return datasetService.getStatus();
    }

    @GetMapping("/validation")
    public DatasetValidationResponse validation() {
        return datasetService.getLastValidation();
    }

    @GetMapping("/sample-workbook")
    public ResponseEntity<byte[]> downloadSampleWorkbook() {
        byte[] bytes = datasetService.getSampleWorkbookBytes();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=spareiq_sample_dataset.xlsx")
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(bytes);
    }

    private byte[] readBytes(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Uploaded Excel file is empty");
        }
        try {
            return file.getBytes();
        } catch (IOException ex) {
            throw new BadRequestException("Failed to read uploaded file: " + ex.getMessage());
        }
    }
}
