package com.spareiq.entity;

import com.spareiq.entity.enums.DemandGranularity;
import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "demand_history", indexes = {
    @Index(name = "idx_demand_part_date", columnList = "spare_part_id,period_date")
})
public class DemandHistory {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "spare_part_id", nullable = false)
    private SparePart sparePart;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "asset_id")
    private Asset asset;

    @Column(name = "period_date", nullable = false)
    private LocalDate periodDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private DemandGranularity granularity = DemandGranularity.MONTHLY;

    @Column(name = "actual_quantity", nullable = false)
    private Double actualQuantity;

    @Column(length = 250)
    private String notes;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public SparePart getSparePart() { return sparePart; }
    public void setSparePart(SparePart sparePart) { this.sparePart = sparePart; }
    public Asset getAsset() { return asset; }
    public void setAsset(Asset asset) { this.asset = asset; }
    public LocalDate getPeriodDate() { return periodDate; }
    public void setPeriodDate(LocalDate periodDate) { this.periodDate = periodDate; }
    public DemandGranularity getGranularity() { return granularity; }
    public void setGranularity(DemandGranularity granularity) { this.granularity = granularity; }
    public Double getActualQuantity() { return actualQuantity; }
    public void setActualQuantity(Double actualQuantity) { this.actualQuantity = actualQuantity; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
}
