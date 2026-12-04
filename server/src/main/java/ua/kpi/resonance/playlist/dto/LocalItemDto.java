package ua.kpi.resonance.playlist.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import ua.kpi.resonance.media.format.AudioFormat;

/**
 * A file on the playlist owner's computer: the server keeps its path and tags only, so it plays on the
 * computer where the file is and is shown as unavailable elsewhere.
 */
public record LocalItemDto(
        @NotBlank @Size(max = 1024) String path,
        @NotBlank @Size(max = 300) String title,
        @Size(max = 300) String artist,
        @PositiveOrZero int durationSec,
        @NotNull AudioFormat format) {
}
