package ua.kpi.resonance.playlist.dto;

import java.util.List;

/** {@code skipped} lists entries of the M3U file that matched no catalog track, as the file named them. */
public record PlaylistImportResult(PlaylistDto playlist, List<String> skipped) {
}
