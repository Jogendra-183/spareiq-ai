package com.spareiq.repository;

import com.spareiq.entity.Asset;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface AssetRepository extends JpaRepository<Asset, Long> {
    Optional<Asset> findByMachineCode(String machineCode);
}
