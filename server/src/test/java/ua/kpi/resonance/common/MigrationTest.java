package ua.kpi.resonance.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest
@ActiveProfiles("test")
class MigrationTest {

    private static final List<String> TABLES = List.of(
            "users", "refresh_tokens", "artists", "genres", "albums", "album_artists",
            "tracks", "track_artists", "track_genres", "audio_files", "playlists",
            "playlist_items", "eq_presets", "liked_tracks", "listening_history", "player_states");

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void allTablesExist() {
        List<String> existing = jdbc.queryForList(
                "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'",
                String.class);
        assertThat(existing).containsAll(TABLES);
    }

    @Test
    void builtInPresetsSeeded() {
        Integer count = jdbc.queryForObject(
                "SELECT count(*) FROM eq_presets WHERE is_built_in", Integer.class);
        assertThat(count).isEqualTo(8);

        Double firstBand = jdbc.queryForObject(
                "SELECT band_gains[1] FROM eq_presets WHERE is_built_in AND name = 'Bass Boost'",
                Double.class);
        assertThat(firstBand).isEqualTo(8.0);
    }

    @Test
    void bandGainsMustHaveTenValues() {
        assertThatThrownBy(() -> jdbc.update(
                "INSERT INTO eq_presets(name, preamp_db, band_gains, is_built_in) "
                        + "VALUES ('Broken', 0, ARRAY[0,0,0,0,0,0,0,0,0]::real[], false)"))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
