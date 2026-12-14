package com.spareiq.ai;

import com.spareiq.config.AppProperties;
import com.spareiq.dto.AiDtos.OllamaConfigDto;
import com.spareiq.dto.AiDtos.OllamaConfigUpdateRequest;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.*;

@Service
public class OllamaClientService {

    private final AppProperties appProperties;

    public OllamaClientService(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    public OllamaConfigDto getStatusAndConfig() {
        AppProperties.Ollama cfg = appProperties.getOllama();
        List<String> models = listAvailableModels();
        boolean reachable = checkHealth();
        return new OllamaConfigDto(
                cfg.getBaseUrl(),
                cfg.getModel(),
                cfg.getTimeoutSeconds(),
                cfg.getTemperature(),
                cfg.getTopP(),
                cfg.getNumCtx(),
                reachable,
                models
        );
    }

    public OllamaConfigDto updateConfig(OllamaConfigUpdateRequest req) {
        AppProperties.Ollama cfg = appProperties.getOllama();
        if (req.baseUrl() != null && !req.baseUrl().isBlank()) {
            cfg.setBaseUrl(req.baseUrl().trim().replaceAll("/+$", ""));
        }
        if (req.model() != null && !req.model().isBlank()) {
            cfg.setModel(req.model().trim());
        }
        if (req.timeoutSeconds() != null && req.timeoutSeconds() >= 5) {
            cfg.setTimeoutSeconds(req.timeoutSeconds());
        }
        if (req.temperature() != null) {
            cfg.setTemperature(Math.max(0.0, Math.min(1.5, req.temperature())));
        }
        if (req.topP() != null) {
            cfg.setTopP(Math.max(0.1, Math.min(1.0, req.topP())));
        }
        if (req.numCtx() != null && req.numCtx() >= 512) {
            cfg.setNumCtx(req.numCtx());
        }
        return getStatusAndConfig();
    }

    public boolean checkHealth() {
        try {
            RestClient client = buildClient(5);
            client.get().uri("/api/tags").retrieve().toBodilessEntity();
            return true;
        } catch (Exception ex) {
            return false;
        }
    }

    @SuppressWarnings("unchecked")
    public List<String> listAvailableModels() {
        try {
            RestClient client = buildClient(5);
            Map<String, Object> body = client.get().uri("/api/tags").retrieve().body(Map.class);
            if (body == null || !(body.get("models") instanceof List<?> list)) {
                return List.of();
            }
            List<String> names = new ArrayList<>();
            for (Object item : list) {
                if (item instanceof Map<?, ?> m && m.get("name") != null) {
                    names.add(m.get("name").toString());
                }
            }
            return names;
        } catch (Exception ex) {
            return List.of();
        }
    }

    @SuppressWarnings("unchecked")
    public OllamaResult chat(List<Map<String, String>> messages, String modelOverride) {
        AppProperties.Ollama cfg = appProperties.getOllama();
        String model = (modelOverride != null && !modelOverride.isBlank()) ? modelOverride.trim() : cfg.getModel();

        Map<String, Object> options = new LinkedHashMap<>();
        options.put("temperature", cfg.getTemperature());
        options.put("top_p", cfg.getTopP());
        options.put("num_ctx", cfg.getNumCtx());

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("model", model);
        payload.put("messages", messages);
        payload.put("stream", false);
        payload.put("keep_alive", "15m");
        payload.put("options", options);

        try {
            RestClient client = buildClient(cfg.getTimeoutSeconds());
            Map<String, Object> response = client.post()
                    .uri("/api/chat")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(Map.class);

            if (response != null && response.get("message") instanceof Map<?, ?> msgMap) {
                Object content = msgMap.get("content");
                return new OllamaResult(true, model, content != null ? content.toString() : "", null);
            }
            return new OllamaResult(false, model, null, "Ollama returned an empty response payload.");
        } catch (Exception ex) {
            String errMsg = ex.getMessage() != null ? ex.getMessage() : "Connection failed";
            return new OllamaResult(false, model, null,
                    "Unable to reach local Ollama LLM at " + cfg.getBaseUrl() + " (model: " + model + "). " + errMsg);
        }
    }

    private RestClient buildClient(int timeoutSeconds) {
        SimpleClientHttpRequestFactory rf = new SimpleClientHttpRequestFactory();
        rf.setConnectTimeout((int) Duration.ofSeconds(Math.min(10, timeoutSeconds)).toMillis());
        rf.setReadTimeout((int) Duration.ofSeconds(timeoutSeconds).toMillis());
        return RestClient.builder()
                .baseUrl(appProperties.getOllama().getBaseUrl())
                .requestFactory(rf)
                .build();
    }

    public record OllamaResult(boolean ok, String modelUsed, String content, String error) {}
}
