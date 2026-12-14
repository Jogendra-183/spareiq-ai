package com.spareiq.ml;

import com.spareiq.config.AppProperties;
import com.spareiq.exception.BadRequestException;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.time.Duration;
import java.util.List;
import java.util.Map;

@Component
public class MlServiceClient {

    private final AppProperties appProperties;

    public MlServiceClient(AppProperties appProperties) {
        this.appProperties = appProperties;
    }

    private RestClient client() {
        int timeoutSec = appProperties.getMl().getTimeoutSeconds();
        SimpleClientHttpRequestFactory rf = new SimpleClientHttpRequestFactory();
        rf.setConnectTimeout((int) Duration.ofSeconds(20).toMillis());
        rf.setReadTimeout((int) Duration.ofSeconds(timeoutSec).toMillis());
        return RestClient.builder()
                .baseUrl(normalizeBaseUrl(appProperties.getMl().getBaseUrl()))
                .requestFactory(rf)
                .build();
    }

    private String normalizeBaseUrl(String raw) {
        if (raw == null || raw.isBlank()) return "http://127.0.0.1:8001";
        String trimmed = raw.trim().replaceAll("/+$", "");
        if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
            return trimmed;
        }
        return trimmed.contains(".onrender.com") ? "https://" + trimmed : "http://" + trimmed;
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> health() {
        try {
            return client().get().uri("/ml/health").retrieve().body(Map.class);
        } catch (Exception ex) {
            return Map.of("status", "DOWN", "error", ex.getMessage() != null ? ex.getMessage() : "ML service unreachable");
        }
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> uploadDataset(byte[] bytes, String filename) {
        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        ByteArrayResource resource = new ByteArrayResource(bytes) {
            @Override
            public String getFilename() {
                return filename != null ? filename : "dataset.xlsx";
            }
        };
        body.add("file", resource);
        return execute(() -> client().post()
                .uri("/ml/datasets/upload")
                .contentType(MediaType.MULTIPART_FORM_DATA)
                .body(body)
                .retrieve()
                .body(Map.class));
    }

    @SuppressWarnings("unchecked")
    public List<Map<String, Object>> listDatasets() {
        return execute(() -> client().get().uri("/ml/datasets").retrieve().body(List.class));
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> previewDataset(String datasetId, String sheet, int limit) {
        String uri = "/ml/datasets/" + datasetId + "/preview?limit=" + limit + (sheet != null && !sheet.isBlank() ? "&sheet=" + sheet : "");
        return execute(() -> client().get().uri(uri).retrieve().body(Map.class));
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> profileDataset(String datasetId) {
        return execute(() -> client().get().uri("/ml/datasets/" + datasetId + "/profile").retrieve().body(Map.class));
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> postJson(String path, Map<String, Object> payload) {
        return execute(() -> client().post()
                .uri(path)
                .contentType(MediaType.APPLICATION_JSON)
                .body(payload != null ? payload : Map.of())
                .retrieve()
                .body(Map.class));
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> getMap(String path) {
        return execute(() -> client().get().uri(path).retrieve().body(Map.class));
    }

    @SuppressWarnings("unchecked")
    public List<Map<String, Object>> getList(String path) {
        return execute(() -> client().get().uri(path).retrieve().body(List.class));
    }

    private <T> T execute(java.util.function.Supplier<T> call) {
        try {
            return call.get();
        } catch (RestClientResponseException ex) {
            throw new BadRequestException("ML Engine error (" + ex.getStatusCode().value() + "): " + ex.getResponseBodyAsString());
        } catch (Exception ex) {
            throw new IllegalStateException("Python ML Engine unreachable at " + appProperties.getMl().getBaseUrl() + ": " + ex.getMessage(), ex);
        }
    }
}
