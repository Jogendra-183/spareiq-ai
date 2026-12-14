package com.spareiq.controller;

import com.spareiq.entity.MlPredictionHistory;
import com.spareiq.exception.BadRequestException;
import com.spareiq.ml.MlOrchestrationService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/ml")
public class MlController {

    private final MlOrchestrationService mlService;

    public MlController(MlOrchestrationService mlService) {
        this.mlService = mlService;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return mlService.health();
    }

    @PostMapping("/datasets/upload")
    public Map<String, Object> uploadDataset(@RequestParam("file") MultipartFile file, Authentication auth) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Uploaded dataset file is empty");
        }
        try {
            return mlService.uploadDataset(file.getBytes(), file.getOriginalFilename(), auth != null ? auth.getName() : "admin");
        } catch (IOException ex) {
            throw new BadRequestException("Unable to read dataset file: " + ex.getMessage());
        }
    }

    @GetMapping("/datasets")
    public List<Map<String, Object>> listDatasets() {
        return mlService.listDatasets();
    }

    @GetMapping("/datasets/{id}/preview")
    public Map<String, Object> previewDataset(
            @PathVariable String id,
            @RequestParam(required = false) String sheet,
            @RequestParam(defaultValue = "25") int limit
    ) {
        return mlService.previewDataset(id, sheet, limit);
    }

    @GetMapping("/datasets/{id}/profile")
    public Map<String, Object> profileDataset(@PathVariable String id) {
        return mlService.profileDataset(id);
    }

    @PostMapping("/preprocessing/analyze")
    public Map<String, Object> analyzePreprocessing(@RequestBody Map<String, Object> req) {
        return mlService.analyzePreprocessing(req);
    }

    @PostMapping("/preprocessing/execute")
    public Map<String, Object> executePreprocessing(@RequestBody Map<String, Object> req) {
        return mlService.executePreprocessing(req);
    }

    @PostMapping("/training/start")
    public Map<String, Object> startTraining(@RequestBody Map<String, Object> req, Authentication auth) {
        return mlService.startTraining(req, auth != null ? auth.getName() : "admin");
    }

    @GetMapping("/training/{jobId}/status")
    public Map<String, Object> trainingStatus(@PathVariable String jobId) {
        return mlService.getTrainingStatus(jobId);
    }

    @GetMapping("/training/{jobId}/results")
    public Map<String, Object> trainingResults(@PathVariable String jobId) {
        return mlService.getTrainingResults(jobId);
    }

    @GetMapping("/models")
    public List<Map<String, Object>> listModels(
            @RequestParam(required = false) String taskType,
            @RequestParam(defaultValue = "true") boolean includeArchived
    ) {
        return mlService.listModels(taskType, includeArchived);
    }

    @GetMapping("/models/{modelId}")
    public Map<String, Object> getModel(@PathVariable String modelId) {
        return mlService.getModelDetail(modelId);
    }

    @PostMapping("/models/{modelId}/activate")
    public Map<String, Object> activateModel(@PathVariable String modelId) {
        return mlService.activateModel(modelId);
    }

    @PostMapping("/models/{modelId}/archive")
    public Map<String, Object> archiveModel(@PathVariable String modelId) {
        return mlService.archiveModel(modelId);
    }

    @PostMapping("/models/{modelId}/retrain")
    public Map<String, Object> retrainModel(@PathVariable String modelId, Authentication auth) {
        return mlService.retrainModel(modelId, auth != null ? auth.getName() : "admin");
    }

    @PostMapping("/predict/demand")
    public Map<String, Object> predictDemand(@RequestBody(required = false) Map<String, Object> req, Authentication auth) {
        return mlService.predict("demand", req, auth != null ? auth.getName() : "admin");
    }

    @PostMapping("/predict/shortage")
    public Map<String, Object> predictShortage(@RequestBody(required = false) Map<String, Object> req, Authentication auth) {
        return mlService.predict("shortage", req, auth != null ? auth.getName() : "admin");
    }

    @PostMapping("/predict/maintenance")
    public Map<String, Object> predictMaintenance(@RequestBody(required = false) Map<String, Object> req, Authentication auth) {
        return mlService.predict("maintenance", req, auth != null ? auth.getName() : "admin");
    }

    @PostMapping("/predict/overstock")
    public Map<String, Object> predictOverstock(@RequestBody(required = false) Map<String, Object> req, Authentication auth) {
        return mlService.predict("overstock", req, auth != null ? auth.getName() : "admin");
    }

    @PostMapping("/predict/supplier-risk")
    public Map<String, Object> predictSupplierRisk(@RequestBody(required = false) Map<String, Object> req, Authentication auth) {
        return mlService.predict("supplier-risk", req, auth != null ? auth.getName() : "admin");
    }

    @GetMapping("/analytics/summary")
    public Map<String, Object> analyticsSummary() {
        return mlService.analyticsSummary();
    }

    @GetMapping("/analytics/forecast")
    public Map<String, Object> analyticsForecast() {
        return mlService.analyticsForecast();
    }

    @GetMapping("/analytics/feature-importance")
    public Map<String, Object> analyticsFeatureImportance(@RequestParam(defaultValue = "DEMAND_FORECASTING") String taskType) {
        return mlService.analyticsFeatureImportance(taskType);
    }

    @GetMapping("/predictions/history")
    public List<MlPredictionHistory> predictionHistory() {
        return mlService.getPredictionHistory();
    }

    @GetMapping("/preferences")
    public Map<String, Object> getPreferences(Authentication auth) {
        return mlService.getUserPreferences(auth != null ? auth.getName() : "admin");
    }

    @PutMapping("/preferences")
    public Map<String, Object> savePreferences(@RequestBody Map<String, Object> body, Authentication auth) {
        return mlService.saveUserPreferences(auth != null ? auth.getName() : "admin", body);
    }

    @PostMapping("/insights/explain")
    public Map<String, Object> explainWithOllama(@RequestBody(required = false) Map<String, String> body) {
        return mlService.explainMlPredictionsWithOllama(body != null ? body.get("question") : null);
    }
}
