package com.spareiq.repository;

import com.spareiq.entity.MlTrainingJob;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface MlTrainingJobRepository extends JpaRepository<MlTrainingJob, Long> {
    Optional<MlTrainingJob> findByJobCode(String jobCode);
    List<MlTrainingJob> findAllByOrderByCreatedAtDesc();
}
