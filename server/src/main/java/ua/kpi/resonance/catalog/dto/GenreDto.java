package ua.kpi.resonance.catalog.dto;

import java.util.UUID;

/** A genre that has tracks, with how many (the home page shows one card per genre). */
public record GenreDto(UUID id, String name, int trackCount) {
}
