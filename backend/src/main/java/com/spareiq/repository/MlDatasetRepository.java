package com.spareiq.repository;

import com.spareiq.entity.MlDataset;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface MlDatasetRepository extends JpaRepository<MlDataset, Long> {
    Optional<MlDataset> findByDatasetCode(String datasetCode);
    List<MlDataset> findAllByOrderByUploadedAtDesc();
}
