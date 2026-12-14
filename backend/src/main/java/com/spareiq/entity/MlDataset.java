package com.spareiq.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "ml_datasets", indexes = {
    @Index(name = "idx_ml_ds_code", columnList = "dataset_code")
})
public class MlDataset {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "dataset_code", nullable = false, unique = true, length = 80)
    private String datasetCode;

    @Column(nullable = false, length = 200)
    private String filename;

    @Column(name = "file_type", nullable = false, length = 20)
    private String fileType;

    @Column(nullable = false, length = 50)
    private String source;

    @Column(name = "total_rows", nullable = false)
    private Integer totalRows = 0;

    @Column(name = "sheets_json", columnDefinition = "TEXT")
    private String sheetsJson;

    @Column(name = "row_counts_json", columnDefinition = "TEXT")
    private String rowCountsJson;

    @Column(name = "is_valid", nullable = false)
    private boolean valid = true;

    @Column(name = "uploaded_by", length = 80)
    private String uploadedBy;

    @Column(name = "uploaded_at", nullable = false)
    private LocalDateTime uploadedAt = LocalDateTime.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getDatasetCode() { return datasetCode; }
    public void setDatasetCode(String datasetCode) { this.datasetCode = datasetCode; }
    public String getFilename() { return filename; }
    public void setFilename(String filename) { this.filename = filename; }
    public String getFileType() { return fileType; }
    public void setFileType(String fileType) { this.fileType = fileType; }
    public String getSource() { return source; }
    public void setSource(String source) { this.source = source; }
    public Integer getTotalRows() { return totalRows; }
    public void setTotalRows(Integer totalRows) { this.totalRows = totalRows; }
    public String getSheetsJson() { return sheetsJson; }
    public void setSheetsJson(String sheetsJson) { this.sheetsJson = sheetsJson; }
    public String getRowCountsJson() { return rowCountsJson; }
    public void setRowCountsJson(String rowCountsJson) { this.rowCountsJson = rowCountsJson; }
    public boolean isValid() { return valid; }
    public void setValid(boolean valid) { this.valid = valid; }
    public String getUploadedBy() { return uploadedBy; }
    public void setUploadedBy(String uploadedBy) { this.uploadedBy = uploadedBy; }
    public LocalDateTime getUploadedAt() { return uploadedAt; }
    public void setUploadedAt(LocalDateTime uploadedAt) { this.uploadedAt = uploadedAt; }
}
