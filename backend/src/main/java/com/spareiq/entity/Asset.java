package com.spareiq.entity;

import com.spareiq.entity.enums.AssetOperationalStatus;
import com.spareiq.entity.enums.CriticalityLevel;
import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "assets", indexes = {
    @Index(name = "idx_assets_code", columnList = "machine_code"),
    @Index(name = "idx_assets_criticality", columnList = "asset_criticality")
})
public class Asset {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "machine_code", nullable = false, unique = true, length = 40)
    private String machineCode;

    @Column(name = "machine_name", nullable = false, length = 150)
    private String machineName;

    @Column(name = "machine_category", nullable = false, length = 100)
    private String machineCategory;

    @Column(name = "plant_location", length = 120)
    private String plantLocation;

    @Column(length = 120)
    private String manufacturer;

    @Enumerated(EnumType.STRING)
    @Column(name = "asset_criticality", nullable = false, length = 20)
    private CriticalityLevel assetCriticality = CriticalityLevel.MEDIUM;

    @Column(name = "failure_history_count", nullable = false)
    private Integer failureHistoryCount = 0;

    @Column(name = "last_maintenance_date")
    private LocalDate lastMaintenanceDate;

    @Column(name = "next_planned_maintenance")
    private LocalDate nextPlannedMaintenance;

    @Column(name = "downtime_hours", nullable = false)
    private Double downtimeHours = 0.0;

    @Column(name = "primary_failure_mode", length = 150)
    private String primaryFailureMode;

    @Enumerated(EnumType.STRING)
    @Column(name = "operational_status", nullable = false, length = 25)
    private AssetOperationalStatus operationalStatus = AssetOperationalStatus.OPERATIONAL;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getMachineCode() { return machineCode; }
    public void setMachineCode(String machineCode) { this.machineCode = machineCode; }
    public String getMachineName() { return machineName; }
    public void setMachineName(String machineName) { this.machineName = machineName; }
    public String getMachineCategory() { return machineCategory; }
    public void setMachineCategory(String machineCategory) { this.machineCategory = machineCategory; }
    public String getPlantLocation() { return plantLocation; }
    public void setPlantLocation(String plantLocation) { this.plantLocation = plantLocation; }
    public String getManufacturer() { return manufacturer; }
    public void setManufacturer(String manufacturer) { this.manufacturer = manufacturer; }
    public CriticalityLevel getAssetCriticality() { return assetCriticality; }
    public void setAssetCriticality(CriticalityLevel assetCriticality) { this.assetCriticality = assetCriticality; }
    public Integer getFailureHistoryCount() { return failureHistoryCount; }
    public void setFailureHistoryCount(Integer failureHistoryCount) { this.failureHistoryCount = failureHistoryCount; }
    public LocalDate getLastMaintenanceDate() { return lastMaintenanceDate; }
    public void setLastMaintenanceDate(LocalDate lastMaintenanceDate) { this.lastMaintenanceDate = lastMaintenanceDate; }
    public LocalDate getNextPlannedMaintenance() { return nextPlannedMaintenance; }
    public void setNextPlannedMaintenance(LocalDate nextPlannedMaintenance) { this.nextPlannedMaintenance = nextPlannedMaintenance; }
    public Double getDowntimeHours() { return downtimeHours; }
    public void setDowntimeHours(Double downtimeHours) { this.downtimeHours = downtimeHours; }
    public String getPrimaryFailureMode() { return primaryFailureMode; }
    public void setPrimaryFailureMode(String primaryFailureMode) { this.primaryFailureMode = primaryFailureMode; }
    public AssetOperationalStatus getOperationalStatus() { return operationalStatus; }
    public void setOperationalStatus(AssetOperationalStatus operationalStatus) { this.operationalStatus = operationalStatus; }
}
