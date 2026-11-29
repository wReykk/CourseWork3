package ua.kpi.resonance.catalog.dto;

import java.util.UUID;

public record AlbumRef(UUID id, String title, String coverUrl) {
}
