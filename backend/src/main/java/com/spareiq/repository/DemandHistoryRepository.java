package com.spareiq.repository;

import com.spareiq.entity.DemandHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.time.LocalDate;
import java.util.List;

public interface DemandHistoryRepository extends JpaRepository<DemandHistory, Long> {
    List<DemandHistory> findBySparePartIdOrderByPeriodDateAsc(Long sparePartId);
    boolean existsBySparePartIdAndPeriodDate(Long sparePartId, LocalDate periodDate);

    @Query("SELECT d FROM DemandHistory d LEFT JOIN FETCH d.sparePart LEFT JOIN FETCH d.asset ORDER BY d.periodDate ASC")
    List<DemandHistory> findAllWithRelationsOrderByPeriodDateAsc();
}
