package com.spareiq.repository;

import com.spareiq.entity.InventoryTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
import java.util.Optional;

public interface InventoryTransactionRepository extends JpaRepository<InventoryTransaction, Long> {
    Optional<InventoryTransaction> findByTransactionCode(String transactionCode);
    List<InventoryTransaction> findBySparePartIdOrderByTransactionDateDesc(Long sparePartId);

    @Query("SELECT t FROM InventoryTransaction t LEFT JOIN FETCH t.sparePart LEFT JOIN FETCH t.asset ORDER BY t.transactionDate DESC")
    List<InventoryTransaction> findAllOrderByDateDesc();
}
