package com.spareiq.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import java.util.List;

@Configuration
@ConfigurationProperties(prefix = "spareiq")
public class AppProperties {
    private Jwt jwt = new Jwt();
    private Ollama ollama = new Ollama();
    private Dataset dataset = new Dataset();
    private Ml ml = new Ml();
    private Cors cors = new Cors();

    public static class Jwt {
        private String secret;
        private long expirationMs = 86400000L;
        public String getSecret() { return secret; }
        public void setSecret(String secret) { this.secret = secret; }
        public long getExpirationMs() { return expirationMs; }
        public void setExpirationMs(long expirationMs) { this.expirationMs = expirationMs; }
    }

    public static class Ollama {
        private String baseUrl = "http://127.0.0.1:11434";
        private String model = "llama3.2:3b";
        private int timeoutSeconds = 180;
        private double temperature = 0.2;
        private double topP = 0.9;
        private int numCtx = 4096;

        public String getBaseUrl() { return baseUrl; }
        public void setBaseUrl(String baseUrl) { this.baseUrl = baseUrl; }
        public String getModel() { return model; }
        public void setModel(String model) { this.model = model; }
        public int getTimeoutSeconds() { return timeoutSeconds; }
        public void setTimeoutSeconds(int timeoutSeconds) { this.timeoutSeconds = timeoutSeconds; }
        public double getTemperature() { return temperature; }
        public void setTemperature(double temperature) { this.temperature = temperature; }
        public double getTopP() { return topP; }
        public void setTopP(double topP) { this.topP = topP; }
        public int getNumCtx() { return numCtx; }
        public void setNumCtx(int numCtx) { this.numCtx = numCtx; }
    }

    public static class Dataset {
        private boolean autoSeed = true;
        private String samplePath = "../data/spareiq_sample_dataset.xlsx";
        public boolean isAutoSeed() { return autoSeed; }
        public void setAutoSeed(boolean autoSeed) { this.autoSeed = autoSeed; }
        public String getSamplePath() { return samplePath; }
        public void setSamplePath(String samplePath) { this.samplePath = samplePath; }
    }

    public static class Ml {
        private String baseUrl = "http://127.0.0.1:8001";
        private int timeoutSeconds = 120;
        public String getBaseUrl() { return baseUrl; }
        public void setBaseUrl(String baseUrl) { this.baseUrl = baseUrl; }
        public int getTimeoutSeconds() { return timeoutSeconds; }
        public void setTimeoutSeconds(int timeoutSeconds) { this.timeoutSeconds = timeoutSeconds; }
    }

    public static class Cors {
        private List<String> allowedOrigins = List.of("http://localhost:5173");
        public List<String> getAllowedOrigins() { return allowedOrigins; }
        public void setAllowedOrigins(List<String> allowedOrigins) { this.allowedOrigins = allowedOrigins; }
    }

    public Jwt getJwt() { return jwt; }
    public void setJwt(Jwt jwt) { this.jwt = jwt; }
    public Ollama getOllama() { return ollama; }
    public void setOllama(Ollama ollama) { this.ollama = ollama; }
    public Dataset getDataset() { return dataset; }
    public void setDataset(Dataset dataset) { this.dataset = dataset; }
    public Ml getMl() { return ml; }
    public void setMl(Ml ml) { this.ml = ml; }
    public Cors getCors() { return cors; }
    public void setCors(Cors cors) { this.cors = cors; }
}
