package ua.kpi.resonance.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import ua.kpi.resonance.catalog.dto.TrackDto;
import ua.kpi.resonance.common.ResonanceProperties;

/**
 * Not @Transactional on purpose: the import must run in its own real transaction, so that the rollback
 * (and the file cleanup after it) actually happens during the test. Committed rows are removed in tearDown.
 */
@SpringBootTest
@ActiveProfiles("test")
class TrackImportRollbackTest {

    @Autowired
    TrackImportService importer;

    @MockitoSpyBean
    AudioFileRepository audioFiles;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    ResonanceProperties props;

    private Set<String> filesIn(String dir) throws IOException {
        Path path = props.storageDir().resolve(dir);
        if (!Files.isDirectory(path)) {
            return Set.of();
        }
        try (Stream<Path> s = Files.list(path)) {
            return s.map(p -> p.getFileName().toString()).collect(Collectors.toSet());
        }
    }

    private long count(String table) {
        return jdbc.queryForObject("select count(*) from " + table, Long.class);
    }

    private TrackDto importResource(String name) throws IOException {
        try (InputStream in = new ClassPathResource("audio/" + name).getInputStream()) {
            return importer.importFile(in, name);
        }
    }

    @AfterEach
    void tearDown() throws IOException {
        reset(audioFiles);
        jdbc.update("delete from tracks where title = 'Тестовий трек'");
        jdbc.update("delete from albums where title = 'Тест Альбом'");
        jdbc.update("delete from artists where name = 'Тест Виконавець'");
        for (String dir : new String[] {"audio", "covers"}) {
            for (String name : filesIn(dir)) {
                Files.deleteIfExists(props.storageDir().resolve(dir).resolve(name));
            }
        }
    }

    @Test
    void failureAfterFileSavedRollsBackAndDeletesFile() throws IOException {
        Set<String> audioBefore = filesIn("audio");
        Set<String> coversBefore = filesIn("covers");
        long tracks = count("tracks");
        long artists = count("artists");
        long albums = count("albums");
        doThrow(new IllegalStateException("simulated DB failure")).when(audioFiles).save(any());

        assertThatThrownBy(() -> importResource("sine.flac")).isInstanceOf(IllegalStateException.class);

        assertThat(filesIn("audio")).isEqualTo(audioBefore);
        assertThat(filesIn("covers")).isEqualTo(coversBefore);
        assertThat(count("tracks")).isEqualTo(tracks);
        assertThat(count("artists")).isEqualTo(artists);
        assertThat(count("albums")).isEqualTo(albums);
    }

    @Test
    void committedImportKeepsItsFile() throws IOException {
        Set<String> audioBefore = filesIn("audio");

        importResource("sine.flac");

        Set<String> added = filesIn("audio");
        added.removeAll(audioBefore);
        assertThat(added).hasSize(1);
        assertThat(count("audio_files")).isGreaterThanOrEqualTo(1);
    }
}
