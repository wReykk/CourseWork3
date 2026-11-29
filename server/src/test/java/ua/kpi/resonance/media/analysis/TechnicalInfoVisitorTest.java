package ua.kpi.resonance.media.analysis;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.file.Path;
import java.nio.file.Paths;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import ua.kpi.resonance.media.format.AudioFormatDetector;
import ua.kpi.resonance.media.format.UnsupportedAudioFormatException;

class TechnicalInfoVisitorTest {

    static Path fixture(String name) {
        return Paths.get("src/test/resources/audio", name);
    }

    @ParameterizedTest
    @ValueSource(strings = {"sine.mp3", "sine.flac", "sine.wav", "sine.ogg", "sine.opus", "sine.m4a", "flac_named.mp3"})
    void readsDurationAndSampleRate(String name) {
        TechnicalInfo info = AudioFormatDetector.detect(fixture(name)).accept(new TechnicalInfoVisitor());
        assertThat(info.durationSec()).isEqualTo(2);
        assertThat(info.sampleRateHz()).isPositive();
    }

    @Test
    void wavIsPcmMono() {
        TechnicalInfo info = AudioFormatDetector.detect(fixture("sine.wav")).accept(new TechnicalInfoVisitor());
        assertThat(info.codec()).isEqualTo("PCM");
        assertThat(info.channels()).isEqualTo(1);
    }

    @Test
    void codecNamesPerFormat() {
        assertThat(codec("sine.mp3")).isEqualTo("MP3");
        assertThat(codec("sine.flac")).isEqualTo("FLAC");
        assertThat(codec("sine.ogg")).isEqualTo("Vorbis");
        assertThat(codec("sine.opus")).isEqualTo("Opus");
        assertThat(codec("sine.m4a")).isEqualTo("AAC");
    }

    @Test
    void truncatedFileIsRejectedByVisitor() {
        var element = AudioFormatDetector.detect(fixture("truncated.flac"));
        assertThatThrownBy(() -> element.accept(new TechnicalInfoVisitor()))
                .isInstanceOf(UnsupportedAudioFormatException.class);
    }

    private static String codec(String name) {
        return AudioFormatDetector.detect(fixture(name)).accept(new TechnicalInfoVisitor()).codec();
    }
}
