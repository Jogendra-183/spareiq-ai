package com.spareiq.repository;

import com.spareiq.entity.SparePart;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
import java.util.Optional;

public interface SparePartRepository extends JpaRepository<SparePart, Long> {
    Optional<SparePart> findByPartCode(String partCode);
    Optional<SparePart> findByPartNumber(String partNumber);
    List<SparePart> findBySupplierId(Long supplierId);
    List<SparePart> findByCompatibleAssetId(Long assetId);

    @Query("SELECT DISTINCT p FROM SparePart p LEFT JOIN FETCH p.compatibleAsset LEFT JOIN FETCH p.supplier")
    List<SparePart> findAllWithRelations();
}
