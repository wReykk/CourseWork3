package ua.kpi.resonance.playerstate.dto;

import java.util.UUID;

/** The equalizer as the user left it; {@code presetId} is null when the bands were tuned by hand. */
public record EqStateDto(boolean enabled, UUID presetId, float preampDb, float[] bandGains) {
}
