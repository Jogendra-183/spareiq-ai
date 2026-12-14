package com.spareiq.controller;

import com.spareiq.ai.AiChatService;
import com.spareiq.ai.OllamaClientService;
import com.spareiq.dto.AiDtos.*;
import com.spareiq.dto.AnalyticsDtos.AiRecommendationDto;
import com.spareiq.service.RecommendationService;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/ai")
public class AiController {

    private final AiChatService aiChatService;
    private final RecommendationService recommendationService;
    private final OllamaClientService ollamaClientService;

    public AiController(
            AiChatService aiChatService,
            RecommendationService recommendationService,
            OllamaClientService ollamaClientService
    ) {
        this.aiChatService = aiChatService;
        this.recommendationService = recommendationService;
        this.ollamaClientService = ollamaClientService;
    }

    @PostMapping("/chat")
    public ChatResponse chat(@Valid @RequestBody ChatRequest request, Authentication auth) {
        String username = auth != null ? auth.getName() : "admin";
        return aiChatService.chat(request, username);
    }

    @GetMapping("/chat/history")
    public List<ChatSessionDto> chatHistory(Authentication auth) {
        String username = auth != null ? auth.getName() : null;
        return aiChatService.getHistory(username);
    }

    @DeleteMapping("/chat/history/{sessionKey}")
    public void deleteSession(@PathVariable String sessionKey) {
        aiChatService.deleteSession(sessionKey);
    }

    @DeleteMapping("/chat/history")
    public void clearHistory(Authentication auth) {
        aiChatService.clearAllSessions(auth != null ? auth.getName() : null);
    }

    @GetMapping("/insights")
    public List<AiRecommendationDto> insights(@RequestParam(defaultValue = "false") boolean refresh) {
        return recommendationService.getRecommendations(refresh);
    }

    @PostMapping("/insights/refresh")
    public List<AiRecommendationDto> refreshInsights() {
        return recommendationService.getRecommendations(true);
    }

    @PatchMapping("/insights/{id}/status")
    public AiRecommendationDto updateInsightStatus(@PathVariable Long id, @RequestBody Map<String, String> body) {
        return recommendationService.updateStatus(id, body.get("status"));
    }

    @GetMapping("/models")
    public OllamaConfigDto ollamaStatus() {
        return ollamaClientService.getStatusAndConfig();
    }
}
