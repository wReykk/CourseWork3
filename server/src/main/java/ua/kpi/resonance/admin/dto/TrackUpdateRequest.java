package ua.kpi.resonance.admin.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

/** Null fields are left unchanged; {@code artists} keeps its order (the first one is the main artist). */
public record TrackUpdateRequest(
        @Size(max = 255) String title,
        @Min(1) @Max(32767) Integer trackNumber,
        @Size(min = 1, max = 20) List<@NotBlank @Size(max = 255) String> artists,
        @Size(max = 20) List<@NotBlank @Size(max = 100) String> genres) {
}
