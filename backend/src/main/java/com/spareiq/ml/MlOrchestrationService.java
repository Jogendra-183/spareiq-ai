package com.spareiq.ml;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.spareiq.ai.OllamaClientService;
import com.spareiq.entity.*;
import com.spareiq.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.locks.ReentrantLock;

@Service
public class MlOrchestrationService {

    private final MlServiceClient mlClient;
    private final MlDatasetRepository mlDatasetRepo;
    private final MlTrainingJobRepository mlJobRepo;
    private final MlModelRepository mlModelRepo;
    private final MlModelMetricRepository mlMetricRepo;
    private final MlModelFeatureRepository mlFeatureRepo;
    private final MlPredictionRepository mlPredictionRepo;
    private final MlPredictionHistoryRepository mlPredHistoryRepo;
    private final MlUserPreferenceRepository mlUserPrefRepo;
    private final SparePartRepository sparePartRepo;
    private final AssetRepository assetRepo;
    private final SupplierRepository supplierRepo;
    private final UserRepository userRepo;
    private final OllamaClientService ollamaClient;
    private final ObjectMapper objectMapper;
    private final TransactionTemplate txTemplate;
    private final ReentrantLock syncLock = new ReentrantLock();

    public MlOrchestrationService(
            MlServiceClient mlClient,
            MlDatasetRepository mlDatasetRepo,
            MlTrainingJobRepository mlJobRepo,
            MlModelRepository mlModelRepo,
            MlModelMetricRepository mlMetricRepo,
            MlModelFeatureRepository mlFeatureRepo,
            MlPredictionRepository mlPredictionRepo,
            MlPredictionHistoryRepository mlPredHistoryRepo,
            MlUserPreferenceRepository mlUserPrefRepo,
            SparePartRepository sparePartRepo,
            AssetRepository assetRepo,
            SupplierRepository supplierRepo,
            UserRepository userRepo,
            OllamaClientService ollamaClient,
            ObjectMapper objectMapper,
            PlatformTransactionManager txManager
    ) {
        this.mlClient = mlClient;
        this.mlDatasetRepo = mlDatasetRepo;
        this.mlJobRepo = mlJobRepo;
        this.mlModelRepo = mlModelRepo;
        this.mlMetricRepo = mlMetricRepo;
        this.mlFeatureRepo = mlFeatureRepo;
        this.mlPredictionRepo = mlPredictionRepo;
        this.mlPredHistoryRepo = mlPredHistoryRepo;
        this.mlUserPrefRepo = mlUserPrefRepo;
        this.sparePartRepo = sparePartRepo;
        this.assetRepo = assetRepo;
        this.supplierRepo = supplierRepo;
        this.userRepo = userRepo;
        this.ollamaClient = ollamaClient;
        this.objectMapper = objectMapper;
        this.txTemplate = new TransactionTemplate(txManager);
    }

    public Map<String, Object> health() {
        return mlClient.health();
    }

    public Map<String, Object> uploadDataset(byte[] bytes, String filename, String username) {
        Map<String, Object> res = mlClient.uploadDataset(bytes, filename);
        runLockedTx(() -> syncDatasetToPostgres(res, username));
        return res;
    }

    public List<Map<String, Object>> listDatasets() {
        List<Map<String, Object>> list = mlClient.listDatasets();
        runLockedTx(() -> {
            for (Map<String, Object> ds : list) {
                syncDatasetToPostgres(ds, "system");
            }
        });
        return list;
    }

    public Map<String, Object> previewDataset(String datasetId, String sheet, int limit) {
        return mlClient.previewDataset(datasetId, sheet, limit);
    }

    public Map<String, Object> profileDataset(String datasetId) {
        return mlClient.profileDataset(datasetId);
    }

    public Map<String, Object> analyzePreprocessing(Map<String, Object> req) {
        return mlClient.postJson("/ml/preprocessing/analyze", req);
    }

    public Map<String, Object> executePreprocessing(Map<String, Object> req) {
        return mlClient.postJson("/ml/preprocessing/execute", req);
    }

    @Transactional
    public Map<String, Object> startTraining(Map<String, Object> req, String username) {
        Map<String, Object> res = mlClient.postJson("/ml/training/start", req);
        String jobCode = String.valueOf(res.get("jobId"));
        MlTrainingJob job = mlJobRepo.findByJobCode(jobCode).orElseGet(MlTrainingJob::new);
        job.setJobCode(jobCode);
        job.setTaskType(String.valueOf(res.get("taskType")));
        job.setStatus(String.valueOf(res.get("status")));
        job.setProgressPct(toInt(res.get("progressPct"), 0));
        job.setTriggeredBy(username);
        if (req.get("datasetId") != null) {
            mlDatasetRepo.findByDatasetCode(String.valueOf(req.get("datasetId"))).ifPresent(job::setMlDataset);
        }
        job.setAlgorithmsJson(toJson(req.get("algorithms")));
        job.setUpdatedAt(LocalDateTime.now());
        mlJobRepo.save(job);
        return res;
    }

    @Transactional
    public Map<String, Object> getTrainingStatus(String jobId) {
        Map<String, Object> res = mlClient.getMap("/ml/training/" + jobId + "/status");
        mlJobRepo.findByJobCode(jobId).ifPresent(job -> {
            job.setStatus(String.valueOf(res.get("status")));
            job.setProgressPct(toInt(res.get("progressPct"), 0));
            job.setErrorMessage(res.get("error") != null ? String.valueOf(res.get("error")) : null);
            job.setUpdatedAt(LocalDateTime.now());
            mlJobRepo.save(job);
        });
        return res;
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> getTrainingResults(String jobId) {
        Map<String, Object> res = mlClient.getMap("/ml/training/" + jobId + "/results");
        runLockedTx(() -> {
            mlJobRepo.findByJobCode(jobId).ifPresent(job -> {
                job.setStatus(String.valueOf(res.get("status")));
                job.setProgressPct(toInt(res.get("progressPct"), 100));
                job.setErrorMessage(res.get("error") != null ? String.valueOf(res.get("error")) : null);
                job.setUpdatedAt(LocalDateTime.now());
                mlJobRepo.save(job);
            });
            if (res.get("results") instanceof Map<?, ?> resultBody && resultBody.get("models") instanceof List<?> models) {
                for (Object item : models) {
                    if (item instanceof Map<?, ?> m) {
                        syncModelToPostgres((Map<String, Object>) m);
                    }
                }
            }
        });
        return res;
    }

    public List<Map<String, Object>> listModels(String taskType, boolean includeArchived) {
        String path = "/ml/models?includeArchived=" + includeArchived
                + (taskType != null && !taskType.isBlank() ? "&taskType=" + taskType : "");
        return mlClient.getList(path);
    }

    public Map<String, Object> getModelDetail(String modelId) {
        return mlClient.getMap("/ml/models/" + modelId);
    }

    public Map<String, Object> activateModel(String modelId) {
        Map<String, Object> res = mlClient.postJson("/ml/models/" + modelId + "/activate", Map.of());
        runLockedTx(() -> {
            syncModelToPostgres(res);
            String task = String.valueOf(res.get("taskType"));
            for (MlModel m : mlModelRepo.findByTaskTypeOrderByTrainedAtDesc(task)) {
                if (!m.getModelCode().equals(modelId) && "ACTIVE".equals(m.getStatus())) {
                    m.setStatus("TRAINED");
                    mlModelRepo.save(m);
                }
            }
        });
        return res;
    }

    public Map<String, Object> archiveModel(String modelId) {
        Map<String, Object> res = mlClient.postJson("/ml/models/" + modelId + "/archive", Map.of());
        runLockedTx(() -> syncModelToPostgres(res));
        return res;
    }

    @Transactional
    public Map<String, Object> retrainModel(String modelId, String username) {
        Map<String, Object> res = mlClient.postJson("/ml/models/" + modelId + "/retrain", Map.of());
        String jobCode = String.valueOf(res.get("jobId"));
        MlTrainingJob job = new MlTrainingJob();
        job.setJobCode(jobCode);
        job.setTaskType(String.valueOf(res.get("taskType")));
        job.setStatus(String.valueOf(res.get("status")));
        job.setProgressPct(toInt(res.get("progressPct"), 5));
        job.setTriggeredBy(username);
        mlJobRepo.save(job);
        return res;
    }

    public Map<String, Object> predict(String endpointSuffix, Map<String, Object> req, String username) {
        Map<String, Object> res = mlClient.postJson("/ml/predict/" + endpointSuffix, req);
        runLockedTx(() -> persistPredictionsToPostgres(res, username));
        return res;
    }

    private void runLockedTx(Runnable action) {
        syncLock.lock();
        try {
            txTemplate.executeWithoutResult(status -> action.run());
        } finally {
            syncLock.unlock();
        }
    }

    public Map<String, Object> analyticsSummary() {
        return mlClient.getMap("/ml/analytics/summary");
    }

    public Map<String, Object> analyticsForecast() {
        return mlClient.getMap("/ml/analytics/forecast");
    }

    public Map<String, Object> analyticsFeatureImportance(String taskType) {
        return mlClient.getMap("/ml/analytics/feature-importance?taskType=" + taskType);
    }

    public List<MlPredictionHistory> getPredictionHistory() {
        return mlPredHistoryRepo.findAllByOrderByExecutedAtDesc();
    }

    @Transactional
    public Map<String, Object> getUserPreferences(String username) {
        User user = userRepo.findByUsername(username).orElse(null);
        if (user == null) return Map.of("preferredTask", "DEMAND_FORECASTING");
        return mlUserPrefRepo.findByUserId(user.getId())
                .map(p -> Map.<String, Object>of(
                        "preferredTask", p.getPreferredTask() != null ? p.getPreferredTask() : "DEMAND_FORECASTING",
                        "preferredDatasetCode", p.getPreferredDatasetCode() != null ? p.getPreferredDatasetCode() : "",
                        "preferencesJson", p.getPreferencesJson() != null ? p.getPreferencesJson() : "{}"
                ))
                .orElse(Map.of("preferredTask", "DEMAND_FORECASTING"));
    }

    @Transactional
    public Map<String, Object> saveUserPreferences(String username, Map<String, Object> body) {
        User user = userRepo.findByUsername(username).orElseThrow();
        MlUserPreference pref = mlUserPrefRepo.findByUserId(user.getId()).orElseGet(() -> {
            MlUserPreference p = new MlUserPreference();
            p.setUser(user);
            return p;
        });
        if (body.get("preferredTask") != null) pref.setPreferredTask(String.valueOf(body.get("preferredTask")));
        if (body.get("preferredDatasetCode") != null) pref.setPreferredDatasetCode(String.valueOf(body.get("preferredDatasetCode")));
        if (body.get("preferencesJson") != null) pref.setPreferencesJson(toJson(body.get("preferencesJson")));
        pref.setUpdatedAt(LocalDateTime.now());
        mlUserPrefRepo.save(pref);
        return getUserPreferences(username);
    }

    public Map<String, Object> explainMlPredictionsWithOllama(String question) {
        Map<String, Object> summary = analyticsSummary();
        List<MlPrediction> dbPreds = mlPredictionRepo.findAll();

        StringBuilder ctx = new StringBuilder();
        ctx.append("=== VERIFIED TRAINED ML MODELS & METRICS ===\n");
        ctx.append("Total Trained Models: ").append(summary.get("totalTrainedModels"))
                .append(" | Active Models: ").append(summary.get("activeModelsCount"))
                .append(" | Best Model: ").append(summary.get("bestModelPerformance")).append("\n\n");

        if (summary.get("activeModels") instanceof List<?> activeList) {
            for (Object o : activeList) {
                if (o instanceof Map<?, ?> m) {
                    ctx.append(String.format("- Model %s | Task: %s | Algorithm: %s | Metrics: %s\n",
                            m.get("modelId"), m.get("taskType"), m.get("algorithm"), toJson(m.get("metrics"))));
                }
            }
        }

        ctx.append("\n=== PERSISTED ML PREDICTIONS FROM POSTGRESQL (").append(dbPreds.size()).append(" ROWS) ===\n");
        for (MlPrediction p : dbPreds.stream().limit(45).toList()) {
            ctx.append(String.format("- [%s | %s] %s (%s): Value=%.2f, Label=%s, Confidence=%s\n",
                    p.getTaskType(), p.getSourceType(), p.getEntityCode(), p.getEntityName(),
                    p.getPredictedValue() != null ? p.getPredictedValue() : 0.0,
                    p.getPredictedLabel() != null ? p.getPredictedLabel() : "-",
                    p.getConfidenceScore() != null ? p.getConfidenceScore() : "N/A"));
        }

        String prompt = (question != null && !question.isBlank())
                ? question
                : "Explain the active ML model predictions, top demand increases, critical shortage risks, high-priority machines, and supplier risks based strictly on the verified ML results.";

        List<Map<String, String>> msgs = List.of(
                Map.of("role", "system", "content",
                        "You are SpareIQ AI. Explain the verified Machine Learning predictions and evaluation metrics below in clear executive language and Markdown tables. NEVER invent numerical predictions, model accuracy, or stock quantities not present in the context.\n\n" + ctx),
                Map.of("role", "user", "content", prompt)
        );

        OllamaClientService.OllamaResult llm = ollamaClient.chat(msgs, null);
        return Map.of(
                "ollamaAvailable", llm.ok(),
                "modelUsed", llm.modelUsed(),
                "explanation", llm.ok() ? llm.content() : ("Ollama unavailable: " + llm.error()),
                "predictionsAnalyzed", dbPreds.size(),
                "activeModels", summary.getOrDefault("activeModels", List.of())
        );
    }

    private void syncDatasetToPostgres(Map<String, Object> ds, String username) {
        if (ds == null || ds.get("datasetId") == null) return;
        String code = String.valueOf(ds.get("datasetId"));
        MlDataset entity = mlDatasetRepo.findByDatasetCode(code).orElseGet(MlDataset::new);
        entity.setDatasetCode(code);
        entity.setFilename(String.valueOf(ds.getOrDefault("filename", "dataset.xlsx")));
        entity.setFileType(String.valueOf(ds.getOrDefault("fileType", "xlsx")));
        entity.setSource(String.valueOf(ds.getOrDefault("source", "UPLOAD")));
        entity.setTotalRows(toInt(ds.get("totalRows"), 0));
        entity.setSheetsJson(toJson(ds.get("sheets")));
        entity.setRowCountsJson(toJson(ds.get("rowCounts")));
        entity.setValid(Boolean.parseBoolean(String.valueOf(ds.getOrDefault("isValid", true))));
        entity.setUploadedBy(username);
        mlDatasetRepo.save(entity);
    }

    @SuppressWarnings("unchecked")
    private void syncModelToPostgres(Map<String, Object> m) {
        if (m == null || m.get("modelId") == null) return;
        String code = String.valueOf(m.get("modelId"));
        MlModel entity = mlModelRepo.findByModelCode(code).orElseGet(MlModel::new);
        entity.setModelCode(code);
        entity.setTaskType(String.valueOf(m.get("taskType")));
        entity.setModelType(String.valueOf(m.get("modelType")));
        entity.setAlgorithm(String.valueOf(m.get("algorithm")));
        entity.setTargetColumn(m.get("targetColumn") != null ? String.valueOf(m.get("targetColumn")) : null);
        entity.setHyperparametersJson(toJson(m.get("hyperparameters")));
        entity.setArtifactPath(String.valueOf(m.getOrDefault("artifactPath", "")));
        entity.setValidationNote(m.get("validationNote") != null ? String.valueOf(m.get("validationNote")) : null);
        entity.setStatus(String.valueOf(m.getOrDefault("status", "TRAINED")));
        if (m.get("datasetId") != null) {
            mlDatasetRepo.findByDatasetCode(String.valueOf(m.get("datasetId"))).ifPresent(entity::setMlDataset);
        }
        entity = mlModelRepo.save(entity);

        mlMetricRepo.deleteByMlModelId(entity.getId());
        if (m.get("metrics") instanceof Map<?, ?> metricsMap) {
            for (Map.Entry<?, ?> e : metricsMap.entrySet()) {
                MlModelMetric metric = new MlModelMetric();
                metric.setMlModel(entity);
                metric.setMetricName(String.valueOf(e.getKey()));
                if (e.getValue() instanceof Number n) {
                    metric.setMetricValue(n.doubleValue());
                } else {
                    metric.setMetricJson(toJson(e.getValue()));
                }
                mlMetricRepo.save(metric);
            }
        }

        mlFeatureRepo.deleteByMlModelId(entity.getId());
        if (m.get("featureImportance") instanceof List<?> fiList) {
            for (Object item : fiList) {
                if (item instanceof Map<?, ?> f) {
                    MlModelFeature feat = new MlModelFeature();
                    feat.setMlModel(entity);
                    feat.setFeatureName(String.valueOf(f.get("feature")));
                    if (f.get("importance") instanceof Number n) {
                        feat.setImportanceScore(n.doubleValue());
                    }
                    mlFeatureRepo.save(feat);
                }
            }
        }
    }

    @SuppressWarnings("unchecked")
    private void persistPredictionsToPostgres(Map<String, Object> res, String username) {
        if (res == null || res.get("taskType") == null) return;
        String taskType = String.valueOf(res.get("taskType"));
        String source = String.valueOf(res.getOrDefault("source", "TRAINED_ML_MODEL"));
        MlModel modelEntity = null;
        String modelCode = null;
        if (res.get("model") instanceof Map<?, ?> modelMap && modelMap.get("modelId") != null) {
            modelCode = String.valueOf(modelMap.get("modelId"));
            modelEntity = mlModelRepo.findByModelCode(modelCode).orElse(null);
        }

        mlPredictionRepo.deleteByTaskType(taskType);

        List<Map<String, Object>> rows = res.get("predictions") instanceof List<?> list
                ? (List<Map<String, Object>>) list
                : List.of();

        for (Map<String, Object> row : rows) {
            MlPrediction p = new MlPrediction();
            p.setMlModel(modelEntity);
            p.setTaskType(taskType);
            p.setSourceType(source);

            String partCode = row.get("partCode") != null ? String.valueOf(row.get("partCode")) : null;
            String machineCode = row.get("machineCode") != null ? String.valueOf(row.get("machineCode")) : null;
            String supplierCode = row.get("supplierCode") != null ? String.valueOf(row.get("supplierCode")) : null;

            if (partCode != null) {
                p.setEntityCode(partCode);
                p.setEntityName(String.valueOf(row.getOrDefault("partName", partCode)));
                sparePartRepo.findByPartCode(partCode).ifPresent(p::setSparePart);
            } else if (machineCode != null) {
                p.setEntityCode(machineCode);
                p.setEntityName(String.valueOf(row.getOrDefault("machineName", machineCode)));
                assetRepo.findByMachineCode(machineCode).ifPresent(p::setAsset);
            } else if (supplierCode != null) {
                p.setEntityCode(supplierCode);
                p.setEntityName(String.valueOf(row.getOrDefault("supplierName", supplierCode)));
                supplierRepo.findBySupplierCode(supplierCode).ifPresent(p::setSupplier);
            } else {
                p.setEntityCode("UNKNOWN");
            }

            if (row.get("predictedNextMonth") instanceof Number n) p.setPredictedValue(n.doubleValue());
            else if (row.get("ruleBasedRiskScore") instanceof Number n) p.setPredictedValue(n.doubleValue());
            else if (row.get("supplierRiskScore") instanceof Number n) p.setPredictedValue(n.doubleValue());
            else if (row.get("excessQuantity") instanceof Number n) p.setPredictedValue(n.doubleValue());
            else if (row.get("predictedDemand") instanceof Number n) p.setPredictedValue(n.doubleValue());

            if (row.get("predictedRisk") != null) p.setPredictedLabel(String.valueOf(row.get("predictedRisk")));
            else if (row.get("mlPredictedPriority") != null) p.setPredictedLabel(String.valueOf(row.get("mlPredictedPriority")));
            else if (row.get("ruleBasedPriority") != null) p.setPredictedLabel(String.valueOf(row.get("ruleBasedPriority")));
            else if (row.get("classification") != null) p.setPredictedLabel(String.valueOf(row.get("classification")));
            else if (row.get("riskTier") != null) p.setPredictedLabel(String.valueOf(row.get("riskTier")));

            if (row.get("confidence") instanceof Number n) p.setConfidenceScore(n.doubleValue());
            else if (row.get("mlConfidence") instanceof Number n) p.setConfidenceScore(n.doubleValue());

            p.setPayloadJson(toJson(row));
            p.setPredictedAt(LocalDateTime.now());
            mlPredictionRepo.save(p);
        }

        MlPredictionHistory hist = new MlPredictionHistory();
        hist.setTaskType(taskType);
        hist.setModelCode(modelCode);
        hist.setSourceType(source);
        hist.setRecordsPredicted(rows.size());
        hist.setSummaryJson(toJson(Map.of("datasetId", res.getOrDefault("datasetId", ""), "source", source)));
        hist.setExecutedBy(username);
        hist.setExecutedAt(LocalDateTime.now());
        mlPredHistoryRepo.save(hist);
    }

    private int toInt(Object val, int fallback) {
        if (val instanceof Number n) return n.intValue();
        try {
            return val != null ? Integer.parseInt(val.toString()) : fallback;
        } catch (Exception e) {
            return fallback;
        }
    }

    private String toJson(Object obj) {
        if (obj == null) return null;
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            return null;
        }
    }
}
