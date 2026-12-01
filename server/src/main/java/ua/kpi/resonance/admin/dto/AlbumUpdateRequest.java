package ua.kpi.resonance.admin.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

/** Null fields are left unchanged. */
public record AlbumUpdateRequest(@Size(max = 255) String title, @Min(1000) @Max(9999) Integer releaseYear) {
}
