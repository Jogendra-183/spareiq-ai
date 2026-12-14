package com.spareiq.repository;

import com.spareiq.entity.MlModel;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface MlModelRepository extends JpaRepository<MlModel, Long> {
    Optional<MlModel> findByModelCode(String modelCode);
    List<MlModel> findAllByOrderByTrainedAtDesc();
    List<MlModel> findByTaskTypeOrderByTrainedAtDesc(String taskType);
    Optional<MlModel> findByTaskTypeAndStatus(String taskType, String status);
}
