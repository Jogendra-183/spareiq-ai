package com.spareiq.controller;

import com.spareiq.ai.OllamaClientService;
import com.spareiq.dto.AiDtos.OllamaConfigDto;
import com.spareiq.dto.AiDtos.OllamaConfigUpdateRequest;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/settings")
public class SettingsController {

    private final OllamaClientService ollamaClientService;

    public SettingsController(OllamaClientService ollamaClientService) {
        this.ollamaClientService = ollamaClientService;
    }

    @GetMapping("/ollama")
    public OllamaConfigDto getOllamaSettings() {
        return ollamaClientService.getStatusAndConfig();
    }

    @PutMapping("/ollama")
    public OllamaConfigDto updateOllamaSettings(@RequestBody OllamaConfigUpdateRequest request) {
        return ollamaClientService.updateConfig(request);
    }
}
