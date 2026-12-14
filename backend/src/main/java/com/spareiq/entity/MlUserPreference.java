package com.spareiq.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "ml_user_preferences", indexes = {
    @Index(name = "idx_ml_pref_user", columnList = "user_id")
})
public class MlUserPreference {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "preferred_task", length = 50)
    private String preferredTask = "DEMAND_FORECASTING";

    @Column(name = "preferred_dataset_code", length = 80)
    private String preferredDatasetCode;

    @Column(name = "preferences_json", columnDefinition = "TEXT")
    private String preferencesJson;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getPreferredTask() { return preferredTask; }
    public void setPreferredTask(String preferredTask) { this.preferredTask = preferredTask; }
    public String getPreferredDatasetCode() { return preferredDatasetCode; }
    public void setPreferredDatasetCode(String preferredDatasetCode) { this.preferredDatasetCode = preferredDatasetCode; }
    public String getPreferencesJson() { return preferencesJson; }
    public void setPreferencesJson(String preferencesJson) { this.preferencesJson = preferencesJson; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
