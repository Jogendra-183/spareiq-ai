package com.spareiq.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "ml_models", indexes = {
    @Index(name = "idx_ml_model_code", columnList = "model_code"),
    @Index(name = "idx_ml_model_task", columnList = "task_type")
})
public class MlModel {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "model_code", nullable = false, unique = true, length = 80)
    private String modelCode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "ml_dataset_id")
    private MlDataset mlDataset;

    @Column(name = "task_type", nullable = false, length = 50)
    private String taskType;

    @Column(name = "model_type", nullable = false, length = 40)
    private String modelType;

    @Column(nullable = false, length = 100)
    private String algorithm;

    @Column(name = "target_column", length = 80)
    private String targetColumn;

    @Column(name = "hyperparameters_json", columnDefinition = "TEXT")
    private String hyperparametersJson;

    @Column(name = "artifact_path", nullable = false, length = 350)
    private String artifactPath;

    @Column(name = "validation_note", columnDefinition = "TEXT")
    private String validationNote;

    @Column(nullable = false, length = 30)
    private String status = "TRAINED";

    @Column(name = "trained_at", nullable = false)
    private LocalDateTime trainedAt = LocalDateTime.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getModelCode() { return modelCode; }
    public void setModelCode(String modelCode) { this.modelCode = modelCode; }
    public MlDataset getMlDataset() { return mlDataset; }
    public void setMlDataset(MlDataset mlDataset) { this.mlDataset = mlDataset; }
    public String getTaskType() { return taskType; }
    public void setTaskType(String taskType) { this.taskType = taskType; }
    public String getModelType() { return modelType; }
    public void setModelType(String modelType) { this.modelType = modelType; }
    public String getAlgorithm() { return algorithm; }
    public void setAlgorithm(String algorithm) { this.algorithm = algorithm; }
    public String getTargetColumn() { return targetColumn; }
    public void setTargetColumn(String targetColumn) { this.targetColumn = targetColumn; }
    public String getHyperparametersJson() { return hyperparametersJson; }
    public void setHyperparametersJson(String hyperparametersJson) { this.hyperparametersJson = hyperparametersJson; }
    public String getArtifactPath() { return artifactPath; }
    public void setArtifactPath(String artifactPath) { this.artifactPath = artifactPath; }
    public String getValidationNote() { return validationNote; }
    public void setValidationNote(String validationNote) { this.validationNote = validationNote; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public LocalDateTime getTrainedAt() { return trainedAt; }
    public void setTrainedAt(LocalDateTime trainedAt) { this.trainedAt = trainedAt; }
}
