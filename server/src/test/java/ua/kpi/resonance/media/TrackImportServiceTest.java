package ua.kpi.resonance.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.catalog.AlbumRepository;
import ua.kpi.resonance.catalog.ArtistRepository;
import ua.kpi.resonance.catalog.TrackRepository;
import ua.kpi.resonance.catalog.dto.TrackDto;
import ua.kpi.resonance.common.ApiException;
import ua.kpi.resonance.common.ResonanceProperties;
import ua.kpi.resonance.media.format.AudioFormat;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class TrackImportServiceTest {

    @Autowired
    TrackImportService importer;

    @Autowired
    TrackRepository tracks;

    @Autowired
    ArtistRepository artists;

    @Autowired
    AlbumRepository albums;

    @Autowired
    AudioFileRepository audioFiles;

    @Autowired
    ResonanceProperties props;

    private TrackDto importResource(String name) throws IOException {
        try (InputStream in = new ClassPathResource("audio/" + name).getInputStream()) {
            return importer.importFile(in, name);
        }
    }

    private long filesIn(String dir) throws IOException {
        Path path = props.storageDir().resolve(dir);
        if (!Files.isDirectory(path)) {
            return 0;
        }
        try (Stream<Path> s = Files.list(path)) {
            return s.count();
        }
    }

    @Test
    void importsTaggedFlac() throws IOException {
        TrackDto dto = importResource("sine.flac");

        assertThat(dto.title()).isEqualTo("Тестовий трек");
        assertThat(dto.artists()).extracting("name").containsExactly("Тест Виконавець");
        assertThat(dto.album().title()).isEqualTo("Тест Альбом");
        assertThat(dto.genres()).containsExactly("Rock");
        assertThat(dto.durationSec()).isEqualTo(2);
        assertThat(audioFiles.findAll()).hasSize(1);
        AudioFileEntity file = audioFiles.findAll().get(0);
        assertThat(file.getFormat()).isEqualTo(AudioFormat.FLAC);
        assertThat(file.getStoragePath()).startsWith("audio/");
        assertThat(props.storageDir().resolve(file.getStoragePath())).exists();
    }

    @Test
    void reusesExistingArtistAndAlbum() throws IOException {
        importResource("sine.flac");
        importResource("sine.mp3");

        assertThat(tracks.count()).isEqualTo(2);
        assertThat(artists.findAll()).extracting("name").containsOnlyOnce("Тест Виконавець");
        assertThat(albums.findAll()).extracting("title").containsOnlyOnce("Тест Альбом");
    }

    @Test
    void untaggedFileUsesFileName() throws IOException {
        TrackDto dto = importResource("notags.wav");

        assertThat(dto.title()).isEqualTo("notags");
        assertThat(dto.artists()).extracting("name").containsExactly("Невідомий виконавець");
        assertThat(dto.album()).isNull();
    }

    @Test
    void garbageRejectedWithoutOrphans() throws IOException {
        assertRejectedWithoutOrphans("garbage.mp3");
    }

    @Test
    void truncatedRejectedWithoutOrphans() throws IOException {
        assertRejectedWithoutOrphans("truncated.flac");
    }

    private void assertRejectedWithoutOrphans(String name) throws IOException {
        long audioBefore = filesIn("audio");
        long coversBefore = filesIn("covers");
        long tracksBefore = tracks.count();
        long artistsBefore = artists.count();
        long albumsBefore = albums.count();

        assertThatThrownBy(() -> importResource(name))
                .isInstanceOfSatisfying(ApiException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.UNSUPPORTED_MEDIA_TYPE);
                    assertThat(e.getCode()).isEqualTo("UNSUPPORTED_FORMAT");
                });

        assertThat(filesIn("audio")).isEqualTo(audioBefore);
        assertThat(filesIn("covers")).isEqualTo(coversBefore);
        assertThat(tracks.count()).isEqualTo(tracksBefore);
        assertThat(artists.count()).isEqualTo(artistsBefore);
        assertThat(albums.count()).isEqualTo(albumsBefore);
    }

    @Test
    void importFolderSkipsBadFiles() throws IOException {
        Path dir = Files.createTempDirectory("resonance-folder");
        try {
            for (String name : List.of("sine.mp3", "garbage.mp3")) {
                try (InputStream in = new ClassPathResource("audio/" + name).getInputStream()) {
                    Files.copy(in, dir.resolve(name));
                }
            }
            ImportResult result = importer.importFolder(dir);

            assertThat(result.imported()).hasSize(1);
            assertThat(result.skipped()).containsExactly("garbage.mp3");
        } finally {
            try (Stream<Path> s = Files.list(dir)) {
                s.forEach(p -> p.toFile().delete());
            }
            Files.deleteIfExists(dir);
        }
    }

    @Test
    void reimportingFolderSkipsDuplicates() throws IOException {
        Path dir = Files.createTempDirectory("resonance-folder");
        try {
            try (InputStream in = new ClassPathResource("audio/sine.mp3").getInputStream()) {
                Files.copy(in, dir.resolve("sine.mp3"));
            }
            assertThat(importer.importFolder(dir).imported()).hasSize(1);
            long tracksBefore = tracks.count();

            ImportResult again = importer.importFolder(dir);

            assertThat(again.imported()).isEmpty();
            assertThat(again.skipped()).containsExactly("sine.mp3");
            assertThat(tracks.count()).isEqualTo(tracksBefore);
        } finally {
            try (Stream<Path> s = Files.list(dir)) {
                s.forEach(p -> p.toFile().delete());
            }
            Files.deleteIfExists(dir);
        }
    }
}
