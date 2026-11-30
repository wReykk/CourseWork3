package ua.kpi.resonance.equalizer.dto;

import java.util.UUID;

public record EqPresetDto(UUID id, String name, float preampDb, float[] bandGains, boolean builtIn) {
}
