package com.spareiq.repository;

import com.spareiq.entity.MlModelMetric;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MlModelMetricRepository extends JpaRepository<MlModelMetric, Long> {
    List<MlModelMetric> findByMlModelId(Long mlModelId);
    void deleteByMlModelId(Long mlModelId);
}
