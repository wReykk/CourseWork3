package ua.kpi.resonance.equalizer.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Each band gain is additionally checked to lie in [-12, 12] by {@code EqBands.check}. */
public record EqPresetRequest(
        @NotBlank @Size(max = 50) String name,
        @DecimalMin("-12") @DecimalMax("12") float preampDb,
        @NotNull @Size(min = 10, max = 10) float[] bandGains) {
}
