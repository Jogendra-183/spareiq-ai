package com.spareiq.dto;

import jakarta.validation.constraints.NotBlank;
import java.util.List;
import java.util.Map;

public class AiDtos {

    public record ChatRequest(
            String sessionKey,
            @NotBlank(message = "Message cannot be empty") String message,
            String modelOverride
    ) {}

    public record ChatMessageDto(
            Long id,
            String sender,
            String content,
            String modelUsed,
            String contextSummary,
            String createdAt
    ) {}

    public record ChatSessionDto(
            String sessionKey,
            String title,
            String createdAt,
            String updatedAt,
            List<ChatMessageDto> messages
    ) {}

    public record ChatResponse(
            String sessionKey,
            String sessionTitle,
            String reply,
            String modelUsed,
            boolean ollamaAvailable,
            String errorDetail,
            List<String> retrievedTopics,
            Map<String, Object> chartData,
            String createdAt
    ) {}

    public record OllamaConfigDto(
            String baseUrl,
            String model,
            int timeoutSeconds,
            double temperature,
            double topP,
            int numCtx,
            boolean reachable,
            List<String> availableModels
    ) {}

    public record OllamaConfigUpdateRequest(
            String baseUrl,
            String model,
            Integer timeoutSeconds,
            Double temperature,
            Double topP,
            Integer numCtx
    ) {}
}
