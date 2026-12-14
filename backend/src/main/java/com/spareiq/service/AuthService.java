package com.spareiq.service;

import com.spareiq.dto.AuthDtos.*;
import com.spareiq.entity.Role;
import com.spareiq.entity.User;
import com.spareiq.exception.BadRequestException;
import com.spareiq.repository.RoleRepository;
import com.spareiq.repository.UserRepository;
import com.spareiq.security.JwtTokenProvider;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider jwtTokenProvider;

    public AuthService(
            UserRepository userRepository,
            RoleRepository roleRepository,
            PasswordEncoder passwordEncoder,
            AuthenticationManager authenticationManager,
            JwtTokenProvider jwtTokenProvider
    ) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtTokenProvider = jwtTokenProvider;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        if (userRepository.existsByUsername(req.username().trim())) {
            throw new BadRequestException("Username already exists: " + req.username());
        }
        if (userRepository.existsByEmail(req.email().trim())) {
            throw new BadRequestException("Email already registered: " + req.email());
        }
        Role userRole = roleRepository.findByName("ROLE_ENGINEER")
                .orElseGet(() -> roleRepository.save(new Role("ROLE_ENGINEER")));

        User user = new User();
        user.setUsername(req.username().trim());
        user.setEmail(req.email().trim());
        user.setFullName(req.fullName().trim());
        user.setDepartment(req.department() != null && !req.department().isBlank() ? req.department().trim() : "Manufacturing Operations");
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setRoles(Set.of(userRole));
        user = userRepository.save(user);

        Authentication auth = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(req.username().trim(), req.password()));
        String token = jwtTokenProvider.generateToken(auth);
        return new AuthResponse(token, "Bearer", jwtTokenProvider.getExpirationMs(), toProfileDto(user));
    }

    public AuthResponse login(LoginRequest req) {
        Authentication auth = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(req.username().trim(), req.password()));
        String token = jwtTokenProvider.generateToken(auth);
        User user = userRepository.findByUsername(req.username().trim()).orElseThrow();
        return new AuthResponse(token, "Bearer", jwtTokenProvider.getExpirationMs(), toProfileDto(user));
    }

    public UserProfileDto getCurrentUser(String username) {
        User user = userRepository.findByUsername(username).orElseThrow();
        return toProfileDto(user);
    }

    private UserProfileDto toProfileDto(User user) {
        return new UserProfileDto(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getFullName(),
                user.getDepartment(),
                user.getRoles().stream().map(Role::getName).toList()
        );
    }
}
