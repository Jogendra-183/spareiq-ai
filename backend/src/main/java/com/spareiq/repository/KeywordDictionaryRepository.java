package com.spareiq.repository;

import com.spareiq.entity.KeywordDictionary;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface KeywordDictionaryRepository extends JpaRepository<KeywordDictionary, Long> {
    Optional<KeywordDictionary> findByKeywordIgnoreCase(String keyword);
}
