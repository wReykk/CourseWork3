package ua.kpi.resonance.admin.dto;

import jakarta.validation.constraints.Size;

/** Null fields are left unchanged. */
public record ArtistUpdateRequest(@Size(max = 255) String name, @Size(max = 5000) String bio) {
}
