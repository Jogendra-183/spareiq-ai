package com.spareiq.service;

import com.spareiq.dto.AnalyticsDtos.*;
import com.spareiq.entity.DemandHistory;
import com.spareiq.entity.SparePart;
import com.spareiq.entity.enums.DemandGranularity;
import com.spareiq.exception.ResourceNotFoundException;
import com.spareiq.repository.DemandHistoryRepository;
import com.spareiq.repository.SparePartRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Deterministic demand forecasting using Holt's Double Exponential Smoothing
 * combined with linear trend slope, seasonal fluctuation ratio, and backtest accuracy metrics.
 */
@Service
public class ForecastingService {

    private static final DateTimeFormatter MONTH_FMT = DateTimeFormatter.ofPattern("yyyy-MM");

    private final SparePartRepository sparePartRepository;
    private final DemandHistoryRepository demandHistoryRepository;

    public ForecastingService(SparePartRepository sparePartRepository, DemandHistoryRepository demandHistoryRepository) {
        this.sparePartRepository = sparePartRepository;
        this.demandHistoryRepository = demandHistoryRepository;
    }

    public ForecastSummaryDto getForecastSummary() {
        List<SparePart> parts = sparePartRepository.findAllWithRelations();
        List<DemandHistory> allHistory = demandHistoryRepository.findAllWithRelationsOrderByPeriodDateAsc();

        Map<Long, List<DemandHistory>> historyByPart = allHistory.stream()
                .collect(Collectors.groupingBy(d -> d.getSparePart().getId()));

        List<PartForecastDto> allForecasts = parts.stream()
                .map(p -> computePartForecast(p, historyByPart.getOrDefault(p.getId(), List.of())))
                .sorted(Comparator.comparingDouble(PartForecastDto::nextMonthPredicted).reversed())
                .toList();

        List<PartForecastDto> top10 = allForecasts.stream().limit(10).toList();
        List<PartForecastDto> increasing = allForecasts.stream()
                .filter(f -> "INCREASING".equals(f.trendDirection()))
                .sorted(Comparator.comparingDouble(PartForecastDto::trendSlopePerMonth).reversed())
                .toList();

        // Aggregate monthly historical + 3-month predicted totals
        Map<String, Double> monthlyActualTotals = new TreeMap<>();
        for (DemandHistory dh : allHistory) {
            if (dh.getGranularity() == DemandGranularity.MONTHLY) {
                String ym = dh.getPeriodDate().format(MONTH_FMT);
                monthlyActualTotals.merge(ym, dh.getActualQuantity(), Double::sum);
            }
        }

        List<ForecastPoint> aggregateSeries = new ArrayList<>();
        List<Double> totalsList = new ArrayList<>(monthlyActualTotals.values());
        List<String> monthsList = new ArrayList<>(monthlyActualTotals.keySet());

        // Compute in-sample fitted curve using Holt's smoothing on aggregate monthly totals
        HoltResult aggHolt = runHoltsSmoothing(totalsList, 3);
        for (int i = 0; i < monthsList.size(); i++) {
            double actual = round1(totalsList.get(i));
            double fitted = i < aggHolt.fitted.size() ? round1(aggHolt.fitted.get(i)) : actual;
            aggregateSeries.add(new ForecastPoint(monthsList.get(i), actual, fitted, null, null, false));
        }

        LocalDate lastMonth = monthsList.isEmpty()
                ? LocalDate.now().withDayOfMonth(1)
                : LocalDate.parse(monthsList.get(monthsList.size() - 1) + "-01");
        for (int h = 1; h <= 3; h++) {
            String futurePeriod = lastMonth.plusMonths(h).format(MONTH_FMT);
            double pred = round1(h - 1 < aggHolt.forecasts.size() ? aggHolt.forecasts.get(h - 1) : 0.0);
            double margin = round1(Math.max(1.0, pred * (0.08 + h * 0.03)));
            aggregateSeries.add(new ForecastPoint(futurePeriod, null, pred, round1(Math.max(0, pred - margin)), round1(pred + margin), true));
        }

        // Category-wise predicted monthly demand distribution
        Map<String, Double> catTotals = new LinkedHashMap<>();
        for (PartForecastDto f : allForecasts) {
            catTotals.merge(f.category(), f.nextMonthPredicted(), Double::sum);
        }
        List<Map<String, Object>> categoryDistribution = catTotals.entrySet().stream()
                .map(e -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("category", e.getKey());
                    m.put("predictedMonthlyDemand", round1(e.getValue()));
                    return m;
                })
                .sorted((a, b) -> Double.compare((Double) b.get("predictedMonthlyDemand"), (Double) a.get("predictedMonthlyDemand")))
                .toList();

        String periodLabel = lastMonth.plusMonths(1).format(MONTH_FMT) + " to " + lastMonth.plusMonths(3).format(MONTH_FMT) + " (Next 1–3 Months)";
        return new ForecastSummaryDto(
                periodLabel,
                "Holt's Double Exponential Smoothing (alpha=0.45, beta=0.25) with Ordinary Least Squares trend & seasonal variance check",
                "Forecast confidence depends on historical monthly record count per part (12 months yields Medium/High confidence; parts with <3 observations fall back to baseline monthly demand). Daily forecasts are rate-derived where daily logs are absent.",
                aggregateSeries,
                categoryDistribution,
                top10,
                increasing,
                allForecasts
        );
    }

    public PartForecastDto getPartForecast(Long partId) {
        SparePart part = sparePartRepository.findById(partId)
                .orElseThrow(() -> new ResourceNotFoundException("Spare part not found: " + partId));
        List<DemandHistory> history = demandHistoryRepository.findBySparePartIdOrderByPeriodDateAsc(partId);
        return computePartForecast(part, history);
    }

    public Map<Long, Double> computeNextMonthDemandMap(List<SparePart> parts) {
        List<DemandHistory> allHistory = demandHistoryRepository.findAllWithRelationsOrderByPeriodDateAsc();
        Map<Long, List<DemandHistory>> historyByPart = allHistory.stream()
                .collect(Collectors.groupingBy(d -> d.getSparePart().getId()));
        Map<Long, Double> map = new HashMap<>();
        for (SparePart part : parts) {
            PartForecastDto dto = computePartForecast(part, historyByPart.getOrDefault(part.getId(), List.of()));
            map.put(part.getId(), dto.nextMonthPredicted());
        }
        return map;
    }

    public PartForecastDto computePartForecast(SparePart part, List<DemandHistory> records) {
        List<DemandHistory> monthly = records.stream()
                .filter(r -> r.getGranularity() == DemandGranularity.MONTHLY)
                .sorted(Comparator.comparing(DemandHistory::getPeriodDate))
                .toList();
        boolean hasWeekly = records.stream().anyMatch(r -> r.getGranularity() == DemandGranularity.WEEKLY);
        boolean hasDaily = records.stream().anyMatch(r -> r.getGranularity() == DemandGranularity.DAILY);

        double baseline = part.getMonthlyDemand() != null ? part.getMonthlyDemand() : 0.0;
        List<Double> values = monthly.stream().map(DemandHistory::getActualQuantity).toList();

        double histAvg = values.isEmpty() ? baseline : values.stream().mapToDouble(Double::doubleValue).average().orElse(baseline);
        double slope = computeLinearRegressionSlope(values);
        double seasonalityIdx = computeSeasonalityRatio(values);
        boolean seasonalFlag = seasonalityIdx >= 1.35 && values.size() >= 6;

        HoltResult holt = values.isEmpty()
                ? new HoltResult(List.of(), List.of(baseline, baseline, baseline, baseline, baseline, baseline), 0.0, 0.0)
                : runHoltsSmoothing(values, 6);

        double next1 = round1(Math.max(0.0, holt.forecasts.get(0)));
        double next3 = round1(holt.forecasts.stream().limit(3).mapToDouble(Double::doubleValue).sum());
        double next6 = round1(holt.forecasts.stream().limit(6).mapToDouble(Double::doubleValue).sum());

        double weeklyEst;
        if (hasWeekly) {
            List<Double> weeklyVals = records.stream()
                    .filter(r -> r.getGranularity() == DemandGranularity.WEEKLY)
                    .sorted(Comparator.comparing(DemandHistory::getPeriodDate))
                    .map(DemandHistory::getActualQuantity)
                    .toList();
            HoltResult wHolt = runHoltsSmoothing(weeklyVals, 1);
            weeklyEst = round1(Math.max(0.0, wHolt.forecasts.get(0)));
        } else {
            weeklyEst = round1(next1 / 4.33);
        }
        double dailyEst = round1(next1 / 30.0);

        String trend;
        if (values.size() < 3) {
            trend = "INSUFFICIENT_HISTORY";
        } else if (slope > 0.15) {
            trend = "INCREASING";
        } else if (slope < -0.15) {
            trend = "DECREASING";
        } else {
            trend = "STABLE";
        }

        String confidence;
        if (values.size() >= 10 && holt.mape <= 20.0) {
            confidence = "HIGH";
        } else if (values.size() >= 5) {
            confidence = "MEDIUM";
        } else {
            confidence = "LOW";
        }

        List<ForecastPoint> series = new ArrayList<>();
        for (int i = 0; i < monthly.size(); i++) {
            double actual = round1(monthly.get(i).getActualQuantity());
            double fitted = i < holt.fitted.size() ? round1(holt.fitted.get(i)) : actual;
            series.add(new ForecastPoint(monthly.get(i).getPeriodDate().format(MONTH_FMT), actual, fitted, null, null, false));
        }
        LocalDate lastPeriod = monthly.isEmpty()
                ? LocalDate.now().withDayOfMonth(1)
                : monthly.get(monthly.size() - 1).getPeriodDate();
        for (int h = 1; h <= 3; h++) {
            double pred = round1(holt.forecasts.get(h - 1));
            double band = round1(Math.max(0.5, pred * (0.10 + h * 0.04)));
            series.add(new ForecastPoint(
                    lastPeriod.plusMonths(h).format(MONTH_FMT),
                    null,
                    pred,
                    round1(Math.max(0, pred - band)),
                    round1(pred + band),
                    true
            ));
        }

        String periodLabel = lastPeriod.plusMonths(1).format(MONTH_FMT) + " (Next Month) – " + lastPeriod.plusMonths(3).format(MONTH_FMT);
        String limitations = values.size() >= 6
                ? "Based on " + values.size() + " monthly historical records" + (hasWeekly ? " and weekly logs" : "") + "; daily figures are prorated (monthly / 30)."
                : "Limited historical records (" + values.size() + " months). Confidence is " + confidence + "; monitor consumption closely.";

        String rec;
        int avail = part.getAvailableStock();
        if (next1 <= 0.1 && avail > 0) {
            rec = String.format("%s (%s) shows negligible recent demand. Hold off new procurement; review %d available units for overstock.",
                    part.getPartName(), part.getPartCode(), avail);
        } else if ("INCREASING".equals(trend) && avail < next1) {
            rec = String.format("%s (%s) has an increasing demand trend (+%.2f/mo). Expected requirement for next month is %.1f units. Current available inventory (%d units) is insufficient.",
                    part.getPartName(), part.getPartCode(), slope, next1, avail);
        } else if (avail < next1) {
            rec = String.format("%s (%s) next-month forecast is %.1f units, exceeding %d available units. Replenishment needed.",
                    part.getPartName(), part.getPartCode(), next1, avail);
        } else {
            rec = String.format("%s (%s) has %d available units covering the next-month forecast of %.1f units (%s trend).",
                    part.getPartName(), part.getPartCode(), avail, next1, trend.toLowerCase());
        }

        return new PartForecastDto(
                part.getId(),
                part.getPartCode(),
                part.getPartName(),
                part.getCategory(),
                avail,
                round1(histAvg),
                next1,
                next3,
                next6,
                weeklyEst,
                dailyEst,
                hasWeekly,
                hasDaily,
                trend,
                round2(slope),
                round2(seasonalityIdx),
                seasonalFlag,
                round2(holt.mae),
                round1(holt.mape),
                confidence,
                periodLabel,
                values.size() >= 3 ? "Holt's Double Exponential Smoothing" : "Baseline Average",
                limitations,
                rec,
                series
        );
    }

    private HoltResult runHoltsSmoothing(List<Double> data, int horizon) {
        if (data == null || data.isEmpty()) {
            List<Double> zeros = Collections.nCopies(horizon, 0.0);
            return new HoltResult(List.of(), zeros, 0.0, 0.0);
        }
        if (data.size() == 1) {
            double v = data.get(0);
            return new HoltResult(List.of(v), Collections.nCopies(horizon, v), 0.0, 0.0);
        }

        double alpha = 0.45;
        double beta = 0.25;
        double level = data.get(0);
        double trend = data.get(1) - data.get(0);

        List<Double> fitted = new ArrayList<>();
        double absErrSum = 0.0;
        double apeSum = 0.0;
        int evalCount = 0;

        for (int t = 0; t < data.size(); t++) {
            double actual = data.get(t);
            double forecastAtT = Math.max(0.0, level + trend);
            fitted.add(t == 0 ? actual : forecastAtT);

            if (t > 0) {
                double err = Math.abs(actual - forecastAtT);
                absErrSum += err;
                if (actual > 0.01) {
                    apeSum += (err / actual) * 100.0;
                    evalCount++;
                }
            }

            double prevLevel = level;
            level = alpha * actual + (1 - alpha) * (level + trend);
            trend = beta * (level - prevLevel) + (1 - beta) * trend;
        }

        List<Double> forecasts = new ArrayList<>();
        for (int h = 1; h <= horizon; h++) {
            // Dampen trend slightly over multi-month horizon (phi = 0.90) to prevent runaway extrapolation
            double dampedSteps = (1 - Math.pow(0.90, h)) / (1 - 0.90);
            forecasts.add(Math.max(0.0, level + dampedSteps * trend));
        }

        double mae = data.size() > 1 ? absErrSum / (data.size() - 1) : 0.0;
        double mape = evalCount > 0 ? apeSum / evalCount : 0.0;
        return new HoltResult(fitted, forecasts, mae, mape);
    }

    private double computeLinearRegressionSlope(List<Double> values) {
        int n = values.size();
        if (n < 2) return 0.0;
        double sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
        for (int i = 0; i < n; i++) {
            double x = i;
            double y = values.get(i);
            sumX += x;
            sumY += y;
            sumXY += x * y;
            sumX2 += x * x;
        }
        double denom = n * sumX2 - sumX * sumX;
        return denom == 0 ? 0.0 : (n * sumXY - sumX * sumY) / denom;
    }

    private double computeSeasonalityRatio(List<Double> values) {
        if (values.size() < 4) return 1.0;
        double avg = values.stream().mapToDouble(Double::doubleValue).average().orElse(0.0);
        if (avg <= 0.01) return 1.0;
        double max = values.stream().mapToDouble(Double::doubleValue).max().orElse(avg);
        return max / avg;
    }

    private double round1(double v) {
        return Math.round(v * 10.0) / 10.0;
    }

    private double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

    private record HoltResult(List<Double> fitted, List<Double> forecasts, double mae, double mape) {}
}
