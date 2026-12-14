package com.spareiq.repository;

import com.spareiq.entity.MlPredictionHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MlPredictionHistoryRepository extends JpaRepository<MlPredictionHistory, Long> {
    List<MlPredictionHistory> findAllByOrderByExecutedAtDesc();
}
