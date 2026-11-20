package ua.kpi.resonance.media.analysis;

public record TechnicalInfo(String codec, Integer bitrateKbps, Integer sampleRateHz, Integer channels, int durationSec) {
}
