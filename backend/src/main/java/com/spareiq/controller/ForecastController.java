package com.spareiq.controller;

import com.spareiq.dto.AnalyticsDtos.ForecastSummaryDto;
import com.spareiq.dto.AnalyticsDtos.PartForecastDto;
import com.spareiq.service.ForecastingService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/forecast")
public class ForecastController {

    private final ForecastingService forecastingService;

    public ForecastController(ForecastingService forecastingService) {
        this.forecastingService = forecastingService;
    }

    @GetMapping("/summary")
    public ForecastSummaryDto summary() {
        return forecastingService.getForecastSummary();
    }

    @GetMapping("/{partId}")
    public PartForecastDto partForecast(@PathVariable Long partId) {
        return forecastingService.getPartForecast(partId);
    }
}
