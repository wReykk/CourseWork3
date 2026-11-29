package ua.kpi.resonance.media.analysis;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import ua.kpi.resonance.media.format.AudioFormatDetector;

class MetadataExtractionVisitorTest {

    static Path fixture(String name) {
        return Paths.get("src/test/resources/audio", name);
    }

    @ParameterizedTest
    @ValueSource(strings = {"sine.mp3", "sine.flac", "sine.ogg", "sine.opus", "sine.m4a", "flac_named.mp3"})
    void readsTags(String name) {
        TrackTags tags = AudioFormatDetector.detect(fixture(name)).accept(new MetadataExtractionVisitor(name));
        assertThat(tags.title()).isEqualTo("Тестовий трек");
        assertThat(tags.artists()).containsExactly("Тест Виконавець");
        assertThat(tags.album()).isEqualTo("Тест Альбом");
        assertThat(tags.year()).isEqualTo(2024);
        assertThat(tags.trackNumber()).isEqualTo(3);
        assertThat(tags.genre()).isEqualTo("Rock");
    }

    @Test
    void fallsBackWhenNoTags() {
        TrackTags tags = AudioFormatDetector.detect(fixture("notags.wav"))
                .accept(new MetadataExtractionVisitor("notags.wav"));
        assertThat(tags.title()).isEqualTo("notags");
        assertThat(tags.artists()).containsExactly("Невідомий виконавець");
        assertThat(tags.album()).isNull();
    }

    @Test
    void splitsArtists() {
        assertThat(MetadataExtractionVisitor.splitArtists("A; B / C feat. D"))
                .isEqualTo(List.of("A", "B", "C", "D"));
        assertThat(MetadataExtractionVisitor.splitArtists("")).isEqualTo(List.of("Невідомий виконавець"));
    }
}
