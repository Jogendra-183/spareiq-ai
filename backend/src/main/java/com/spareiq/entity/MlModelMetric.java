package com.spareiq.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "ml_model_metrics", indexes = {
    @Index(name = "idx_ml_metric_model", columnList = "ml_model_id")
})
public class MlModelMetric {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ml_model_id", nullable = false)
    private MlModel mlModel;

    @Column(name = "metric_name", nullable = false, length = 60)
    private String metricName;

    @Column(name = "metric_value")
    private Double metricValue;

    @Column(name = "metric_json", columnDefinition = "TEXT")
    private String metricJson;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public MlModel getMlModel() { return mlModel; }
    public void setMlModel(MlModel mlModel) { this.mlModel = mlModel; }
    public String getMetricName() { return metricName; }
    public void setMetricName(String metricName) { this.metricName = metricName; }
    public Double getMetricValue() { return metricValue; }
    public void setMetricValue(Double metricValue) { this.metricValue = metricValue; }
    public String getMetricJson() { return metricJson; }
    public void setMetricJson(String metricJson) { this.metricJson = metricJson; }
}
