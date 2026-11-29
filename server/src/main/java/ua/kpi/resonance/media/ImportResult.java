package ua.kpi.resonance.media;

import java.util.List;
import ua.kpi.resonance.catalog.dto.TrackDto;

/** Outcome of a batch import: created tracks and the names of files that were not accepted. */
public record ImportResult(List<TrackDto> imported, List<String> skipped) {
}
