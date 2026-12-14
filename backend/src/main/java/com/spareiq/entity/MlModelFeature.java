package com.spareiq.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "ml_model_features", indexes = {
    @Index(name = "idx_ml_feat_model", columnList = "ml_model_id")
})
public class MlModelFeature {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ml_model_id", nullable = false)
    private MlModel mlModel;

    @Column(name = "feature_name", nullable = false, length = 120)
    private String featureName;

    @Column(name = "importance_score")
    private Double importanceScore;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public MlModel getMlModel() { return mlModel; }
    public void setMlModel(MlModel mlModel) { this.mlModel = mlModel; }
    public String getFeatureName() { return featureName; }
    public void setFeatureName(String featureName) { this.featureName = featureName; }
    public Double getImportanceScore() { return importanceScore; }
    public void setImportanceScore(Double importanceScore) { this.importanceScore = importanceScore; }
}
