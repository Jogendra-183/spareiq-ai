package com.spareiq.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "keyword_dictionary", indexes = {
    @Index(name = "idx_kw_keyword", columnList = "keyword")
})
public class KeywordDictionary {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 100)
    private String keyword;

    @Column(nullable = false, length = 80)
    private String category;

    @Column(name = "mapped_entity_type", length = 60)
    private String mappedEntityType;

    @Column(name = "mapped_code", length = 60)
    private String mappedCode;

    @Column(length = 250)
    private String synonyms;

    @Column(length = 400)
    private String description;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getKeyword() { return keyword; }
    public void setKeyword(String keyword) { this.keyword = keyword; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getMappedEntityType() { return mappedEntityType; }
    public void setMappedEntityType(String mappedEntityType) { this.mappedEntityType = mappedEntityType; }
    public String getMappedCode() { return mappedCode; }
    public void setMappedCode(String mappedCode) { this.mappedCode = mappedCode; }
    public String getSynonyms() { return synonyms; }
    public void setSynonyms(String synonyms) { this.synonyms = synonyms; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
