package ua.kpi.resonance.media.analysis;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.List;
import org.junit.jupiter.api.Test;
import ua.kpi.resonance.media.format.AudioFormat;
import ua.kpi.resonance.media.format.AudioFormatDetector;

class FormatStatisticsVisitorTest {

    @Test
    void countsPerFormatAndQuality() throws Exception {
        FormatStatisticsVisitor visitor = new FormatStatisticsVisitor();
        for (String name : List.of("sine.mp3", "sine.flac", "sine.wav", "sine.ogg", "sine.opus", "sine.m4a")) {
            AudioFormatDetector.detect(Paths.get("src/test/resources/audio", name)).accept(visitor);
        }
        FormatStatistics stats = visitor.result();
        for (AudioFormat format : AudioFormat.values()) {
            assertThat(stats.byFormat().get(format).count()).isEqualTo(1);
        }
        assertThat(stats.byFormat().get(AudioFormat.FLAC).totalBytes())
                .isEqualTo(Files.size(Paths.get("src/test/resources/audio/sine.flac")));
        assertThat(stats.losslessCount()).isEqualTo(2);
        assertThat(stats.lossyCount()).isEqualTo(4);
    }
}
