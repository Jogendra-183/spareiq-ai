package com.spareiq.controller;

import com.spareiq.dto.AnalyticsDtos.ShortageItemDto;
import com.spareiq.dto.AnalyticsDtos.ShortageSummaryDto;
import com.spareiq.service.ShortageService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/shortages")
public class ShortageController {

    private final ShortageService shortageService;

    public ShortageController(ShortageService shortageService) {
        this.shortageService = shortageService;
    }

    @GetMapping
    public ShortageSummaryDto getShortages(@RequestParam(required = false, defaultValue = "ALL") String risk) {
        return shortageService.getShortageSummary(risk);
    }

    @GetMapping("/recommendations")
    public List<ShortageItemDto> recommendations() {
        return shortageService.getRecommendations();
    }
}
