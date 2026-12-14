package com.spareiq.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

public class AuthDtos {
    public record LoginRequest(
            @NotBlank(message = "Username is required") String username,
            @NotBlank(message = "Password is required") String password
    ) {}

    public record RegisterRequest(
            @NotBlank @Size(min = 3, max = 50) String username,
            @NotBlank @Email String email,
            @NotBlank String fullName,
            @NotBlank @Size(min = 6, max = 100) String password,
            String department
    ) {}

    public record UserProfileDto(
            Long id,
            String username,
            String email,
            String fullName,
            String department,
            List<String> roles
    ) {}

    public record AuthResponse(
            String token,
            String tokenType,
            long expiresInMs,
            UserProfileDto user
    ) {}
}
