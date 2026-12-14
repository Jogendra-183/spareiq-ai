package com.spareiq.config;

import com.spareiq.entity.Role;
import com.spareiq.entity.User;
import com.spareiq.repository.RoleRepository;
import com.spareiq.repository.UserRepository;
import com.spareiq.service.DatasetService;
import com.spareiq.service.RecommendationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Set;

@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final DatasetService datasetService;
    private final RecommendationService recommendationService;

    public DataInitializer(
            RoleRepository roleRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            DatasetService datasetService,
            RecommendationService recommendationService
    ) {
        this.roleRepository = roleRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.datasetService = datasetService;
        this.recommendationService = recommendationService;
    }

    @Override
    public void run(String... args) {
        Role adminRole = roleRepository.findByName("ROLE_ADMIN").orElseGet(() -> roleRepository.save(new Role("ROLE_ADMIN")));
        Role engineerRole = roleRepository.findByName("ROLE_ENGINEER").orElseGet(() -> roleRepository.save(new Role("ROLE_ENGINEER")));

        if (!userRepository.existsByUsername("admin")) {
            User admin = new User();
            admin.setUsername("admin");
            admin.setEmail("admin@spareiq.local");
            admin.setFullName("Plant Maintenance Director");
            admin.setDepartment("Manufacturing Operations");
            admin.setPasswordHash(passwordEncoder.encode("Admin@123"));
            admin.setRoles(Set.of(adminRole, engineerRole));
            userRepository.save(admin);
        }

        if (!userRepository.existsByUsername("engineer")) {
            User eng = new User();
            eng.setUsername("engineer");
            eng.setEmail("engineer@spareiq.local");
            eng.setFullName("Reliability Engineer");
            eng.setDepartment("Reliability & Planning");
            eng.setPasswordHash(passwordEncoder.encode("Engineer@123"));
            eng.setRoles(Set.of(engineerRole));
            userRepository.save(eng);
        }

        try {
            datasetService.seedInitialDatasetIfEmpty();
            recommendationService.getRecommendations(false);
        } catch (Exception ex) {
            log.warn("Initial dataset seeding note: {}", ex.getMessage());
        }
    }
}
