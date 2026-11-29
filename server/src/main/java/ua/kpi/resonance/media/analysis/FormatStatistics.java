package ua.kpi.resonance.media.analysis;

import java.util.Map;
import ua.kpi.resonance.media.format.AudioFormat;

public record FormatStatistics(Map<AudioFormat, Entry> byFormat, long losslessCount, long lossyCount) {

    public record Entry(long count, long totalBytes) {
    }
}
