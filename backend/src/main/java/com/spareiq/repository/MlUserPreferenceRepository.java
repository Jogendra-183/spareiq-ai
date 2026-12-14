package com.spareiq.repository;

import com.spareiq.entity.MlUserPreference;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface MlUserPreferenceRepository extends JpaRepository<MlUserPreference, Long> {
    Optional<MlUserPreference> findByUserId(Long userId);
}
