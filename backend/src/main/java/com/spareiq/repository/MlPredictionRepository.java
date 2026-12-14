package com.spareiq.repository;

import com.spareiq.entity.MlPrediction;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MlPredictionRepository extends JpaRepository<MlPrediction, Long> {
    List<MlPrediction> findByTaskTypeOrderByPredictedAtDesc(String taskType);
    void deleteByTaskType(String taskType);
}
