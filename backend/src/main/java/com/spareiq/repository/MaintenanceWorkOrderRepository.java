package com.spareiq.repository;

import com.spareiq.entity.MaintenanceWorkOrder;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
import java.util.Optional;

public interface MaintenanceWorkOrderRepository extends JpaRepository<MaintenanceWorkOrder, Long> {
    Optional<MaintenanceWorkOrder> findByWorkOrderCode(String workOrderCode);
    List<MaintenanceWorkOrder> findByAssetIdOrderByScheduledDateDesc(Long assetId);
    List<MaintenanceWorkOrder> findBySparePartIdOrderByScheduledDateDesc(Long sparePartId);

    @Query("SELECT w FROM MaintenanceWorkOrder w LEFT JOIN FETCH w.asset LEFT JOIN FETCH w.sparePart ORDER BY w.scheduledDate ASC")
    List<MaintenanceWorkOrder> findAllWithRelations();
}
