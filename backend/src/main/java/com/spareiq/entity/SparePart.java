package com.spareiq.entity;

import com.spareiq.entity.enums.CriticalityLevel;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "spare_parts", indexes = {
    @Index(name = "idx_spare_parts_code", columnList = "part_code"),
    @Index(name = "idx_spare_parts_category", columnList = "category"),
    @Index(name = "idx_spare_parts_criticality", columnList = "criticality")
})
public class SparePart {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "part_code", nullable = false, unique = true, length = 40)
    private String partCode;

    @Column(name = "part_number", nullable = false, length = 80)
    private String partNumber;

    @Column(name = "part_name", nullable = false, length = 180)
    private String partName;

    @Column(nullable = false, length = 100)
    private String category;

    @Column(nullable = false, length = 120)
    private String manufacturer;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "compatible_asset_id")
    private Asset compatibleAsset;

    @Column(name = "compatible_machine_names", length = 250)
    private String compatibleMachineNames;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "supplier_id")
    private Supplier supplier;

    @Column(name = "current_stock", nullable = false)
    private Integer currentStock = 0;

    @Column(name = "reserved_stock", nullable = false)
    private Integer reservedStock = 0;

    @Column(name = "minimum_stock", nullable = false)
    private Integer minimumStock = 5;

    @Column(name = "safety_stock", nullable = false)
    private Integer safetyStock = 3;

    @Column(name = "unit_cost", nullable = false, precision = 12, scale = 2)
    private BigDecimal unitCost = BigDecimal.ZERO;

    @Column(name = "monthly_demand", nullable = false)
    private Double monthlyDemand = 0.0;

    @Column(name = "lead_time_days", nullable = false)
    private Integer leadTimeDays = 10;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private CriticalityLevel criticality = CriticalityLevel.MEDIUM;

    @Column(name = "storage_location", length = 80)
    private String storageLocation;

    @Column(name = "unit_of_measure", length = 20)
    private String unitOfMeasure = "PCS";

    @Column(name = "last_consumption_date")
    private LocalDate lastConsumptionDate;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    @Transient
    public int getAvailableStock() {
        int curr = currentStock != null ? currentStock : 0;
        int res = reservedStock != null ? reservedStock : 0;
        return Math.max(0, curr - res);
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getPartCode() { return partCode; }
    public void setPartCode(String partCode) { this.partCode = partCode; }
    public String getPartNumber() { return partNumber; }
    public void setPartNumber(String partNumber) { this.partNumber = partNumber; }
    public String getPartName() { return partName; }
    public void setPartName(String partName) { this.partName = partName; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getManufacturer() { return manufacturer; }
    public void setManufacturer(String manufacturer) { this.manufacturer = manufacturer; }
    public Asset getCompatibleAsset() { return compatibleAsset; }
    public void setCompatibleAsset(Asset compatibleAsset) { this.compatibleAsset = compatibleAsset; }
    public String getCompatibleMachineNames() { return compatibleMachineNames; }
    public void setCompatibleMachineNames(String compatibleMachineNames) { this.compatibleMachineNames = compatibleMachineNames; }
    public Supplier getSupplier() { return supplier; }
    public void setSupplier(Supplier supplier) { this.supplier = supplier; }
    public Integer getCurrentStock() { return currentStock; }
    public void setCurrentStock(Integer currentStock) { this.currentStock = currentStock; }
    public Integer getReservedStock() { return reservedStock; }
    public void setReservedStock(Integer reservedStock) { this.reservedStock = reservedStock; }
    public Integer getMinimumStock() { return minimumStock; }
    public void setMinimumStock(Integer minimumStock) { this.minimumStock = minimumStock; }
    public Integer getSafetyStock() { return safetyStock; }
    public void setSafetyStock(Integer safetyStock) { this.safetyStock = safetyStock; }
    public BigDecimal getUnitCost() { return unitCost; }
    public void setUnitCost(BigDecimal unitCost) { this.unitCost = unitCost; }
    public Double getMonthlyDemand() { return monthlyDemand; }
    public void setMonthlyDemand(Double monthlyDemand) { this.monthlyDemand = monthlyDemand; }
    public Integer getLeadTimeDays() { return leadTimeDays; }
    public void setLeadTimeDays(Integer leadTimeDays) { this.leadTimeDays = leadTimeDays; }
    public CriticalityLevel getCriticality() { return criticality; }
    public void setCriticality(CriticalityLevel criticality) { this.criticality = criticality; }
    public String getStorageLocation() { return storageLocation; }
    public void setStorageLocation(String storageLocation) { this.storageLocation = storageLocation; }
    public String getUnitOfMeasure() { return unitOfMeasure; }
    public void setUnitOfMeasure(String unitOfMeasure) { this.unitOfMeasure = unitOfMeasure; }
    public LocalDate getLastConsumptionDate() { return lastConsumptionDate; }
    public void setLastConsumptionDate(LocalDate lastConsumptionDate) { this.lastConsumptionDate = lastConsumptionDate; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
