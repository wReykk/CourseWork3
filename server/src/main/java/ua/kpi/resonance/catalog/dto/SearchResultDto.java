package ua.kpi.resonance.catalog.dto;

import java.util.List;

public record SearchResultDto(List<TrackDto> tracks, List<ArtistRef> artists, List<AlbumRef> albums) {
}
