package com.spareiq.repository;

import com.spareiq.entity.DatasetImportLog;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface DatasetImportLogRepository extends JpaRepository<DatasetImportLog, Long> {
    List<DatasetImportLog> findAllByOrderByImportedAtDesc();
}
