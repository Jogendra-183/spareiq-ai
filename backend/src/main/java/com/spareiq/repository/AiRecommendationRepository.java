package com.spareiq.repository;

import com.spareiq.entity.AiRecommendation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
import java.util.Optional;

public interface AiRecommendationRepository extends JpaRepository<AiRecommendation, Long> {
    Optional<AiRecommendation> findByRecommendationCode(String recommendationCode);

    @Query("SELECT r FROM AiRecommendation r LEFT JOIN FETCH r.sparePart LEFT JOIN FETCH r.asset LEFT JOIN FETCH r.supplier ORDER BY r.createdAt DESC")
    List<AiRecommendation> findAllWithRelations();
}
