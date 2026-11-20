package ua.kpi.resonance.playlist.export;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Paths;
import org.junit.jupiter.api.Test;
import ua.kpi.resonance.media.format.AudioFormatDetector;

class M3uEntryVisitorTest {

    private static String entry(String fixture) {
        return AudioFormatDetector.detect(Paths.get("src/test/resources/audio", fixture))
                .accept(new M3uEntryVisitor("A", "B", "http://x/1"));
    }

    @Test
    void losslessGetsQualityLine() {
        String entry = entry("sine.flac");
        assertThat(entry).startsWith("#EXTINF:2,B - A");
        assertThat(entry).contains("#EXTALB-QUALITY:lossless");
        assertThat(entry).endsWith("\nhttp://x/1");
    }

    @Test
    void lossyHasNoQualityLine() {
        String entry = entry("sine.mp3");
        assertThat(entry).startsWith("#EXTINF:2,B - A");
        assertThat(entry).doesNotContain("#EXTALB-QUALITY");
    }
}
