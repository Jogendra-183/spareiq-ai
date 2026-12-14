package com.spareiq.repository;

import com.spareiq.entity.MlModelFeature;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MlModelFeatureRepository extends JpaRepository<MlModelFeature, Long> {
    List<MlModelFeature> findByMlModelIdOrderByImportanceScoreDesc(Long mlModelId);
    void deleteByMlModelId(Long mlModelId);
}
