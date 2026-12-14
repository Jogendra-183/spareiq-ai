package com.spareiq;

import com.spareiq.ai.AiChatService;
import com.spareiq.ai.OllamaClientService;
import com.spareiq.dto.AiDtos.ChatRequest;
import com.spareiq.dto.AiDtos.ChatResponse;
import com.spareiq.dto.AnalyticsDtos.*;
import com.spareiq.dto.DatasetDtos.DatasetValidationResponse;
import com.spareiq.repository.MlDatasetRepository;
import com.spareiq.repository.MlPredictionRepository;
import com.spareiq.repository.MlUserPreferenceRepository;
import com.spareiq.repository.UserRepository;
import com.spareiq.service.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SpareIqIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private DashboardService dashboardService;
    @Autowired private ForecastingService forecastingService;
    @Autowired private ShortageService shortageService;
    @Autowired private OverstockService overstockService;
    @Autowired private MaintenanceService maintenanceService;
    @Autowired private SupplierService supplierService;
    @Autowired private DatasetService datasetService;
    @Autowired private SampleWorkbookBuilder sampleWorkbookBuilder;
    @Autowired private ReportService reportService;
    @Autowired private AiChatService aiChatService;
    @Autowired private OllamaClientService ollamaClientService;
    @Autowired private MlDatasetRepository mlDatasetRepository;
    @Autowired private MlPredictionRepository mlPredictionRepository;
    @Autowired private MlUserPreferenceRepository mlUserPreferenceRepository;
    @Autowired private UserRepository userRepository;

    @Test
    void sampleDatasetSeedsAndAnalyticsComputeAccurately() throws Exception {
        byte[] workbook = sampleWorkbookBuilder.buildSampleWorkbookBytes();
        DatasetValidationResponse validation = datasetService.validateWorkbook(workbook);
        assertThat(validation.valid()).isTrue();
        assertThat(validation.missingSheets()).isEmpty();
        assertThat(validation.presentSheets()).containsAll(DatasetService.REQUIRED_SHEETS);

        DashboardSummaryDto dash = dashboardService.getDashboardSummary();
        assertThat(dash.totalSpareParts()).isEqualTo(24);
        assertThat(dash.criticalShortages()).isGreaterThan(0);
        assertThat(dash.overstockedItems()).isGreaterThan(0);
        assertThat(dash.delayedSuppliers()).isGreaterThan(0);
        assertThat(dash.alerts()).isNotEmpty();

        ForecastSummaryDto forecast = forecastingService.getForecastSummary();
        assertThat(forecast.topHighDemandParts()).hasSize(10);
        assertThat(forecast.increasingTrendParts()).isNotEmpty();

        ShortageSummaryDto shortages = shortageService.getShortageSummary("ALL");
        assertThat(shortages.items().stream().anyMatch(i -> "SP0003".equals(i.partCode()) && "CRITICAL".equals(i.stockoutRisk()))).isTrue();

        OverstockSummaryDto overstock = overstockService.getOverstockSummary();
        assertThat(overstock.items().stream().anyMatch(i -> "SP0002".equals(i.partCode()))).isTrue();
        assertThat(overstock.nonMovingDeadStockCount()).isGreaterThanOrEqualTo(2);

        MaintenanceSummaryDto maint = maintenanceService.getMaintenanceSummary();
        assertThat(maint.machinePriorities()).hasSize(12);
        assertThat(maint.riskMethodologyNote()).contains("Rule-Based");

        SupplierPerformanceSummaryDto suppliers = supplierService.getSupplierPerformance();
        assertThat(suppliers.suppliers()).hasSize(8);
        assertThat(suppliers.delayedPurchaseOrders()).isNotEmpty();
    }

    @Test
    void jwtAuthAndProtectedEndpointsWork() throws Exception {
        // Unauthenticated dashboard should be rejected
        mockMvc.perform(get("/api/dashboard/summary")).andExpect(status().isForbidden());

        // Login with seeded admin
        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"Admin@123\"}"))
                .andExpect(status().isOk())
                .andReturn();

        String body = loginResult.getResponse().getContentAsString();
        String token = body.split("\"token\":\"")[1].split("\"")[0];

        mockMvc.perform(get("/api/dashboard/summary")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/ai/insights")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        byte[] xlsx = reportService.exportReportExcel("SHORTAGE_RISK");
        assertThat(xlsx.length).isGreaterThan(500);

        byte[] csv = reportService.exportReportCsv("OVERSTOCK_ANALYSIS");
        assertThat(new String(csv)).contains("SP0002");
    }

    @Test
    void ollamaRagChatUsesVerifiedDatabaseContext() {
        assertThat(ollamaClientService.checkHealth()).isTrue();
        ChatResponse res = aiChatService.chat(
                new ChatRequest(null, "Which spare parts have critical stockout risk, specifically check SP0003?", null),
                "admin"
        );
        assertThat(res.ollamaAvailable()).isTrue();
        assertThat(res.reply()).contains("SP0003");
        assertThat(res.retrievedTopics()).contains("Shortage Intelligence");
    }

    @Test
    void mlEngineEndpointsSyncWithDatabaseAndServePredictions() throws Exception {
        mockMvc.perform(get("/api/ml/health")).andExpect(status().isForbidden());

        MvcResult loginResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"admin\",\"password\":\"Admin@123\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String token = loginResult.getResponse().getContentAsString().split("\"token\":\"")[1].split("\"")[0];

        mockMvc.perform(get("/api/ml/health")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));

        mockMvc.perform(get("/api/ml/datasets")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/ml/models")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/ml/analytics/summary")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalTrainedModels").isNumber())
                .andExpect(jsonPath("$.activeModelsCount").isNumber());

        mockMvc.perform(post("/api/ml/predict/demand")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.taskType").value("DEMAND_FORECASTING"))
                .andExpect(jsonPath("$.predictions").isArray());

        mockMvc.perform(put("/api/ml/preferences")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"preferredTask\":\"SHORTAGE_RISK\",\"preferredDatasetCode\":\"ds-sample\",\"preferencesJson\":{\"layoutDensity\":\"compact\"}}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.preferredTask").value("SHORTAGE_RISK"))
                .andExpect(jsonPath("$.preferredDatasetCode").value("ds-sample"));

        Long adminId = userRepository.findByUsername("admin").orElseThrow().getId();
        assertThat(mlDatasetRepository.count()).isGreaterThanOrEqualTo(1);
        assertThat(mlPredictionRepository.count()).isGreaterThanOrEqualTo(1);
        assertThat(mlUserPreferenceRepository.findByUserId(adminId)).isPresent();
    }
}
