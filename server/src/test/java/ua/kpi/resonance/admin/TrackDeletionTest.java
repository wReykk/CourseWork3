package ua.kpi.resonance.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import ua.kpi.resonance.common.ResonanceProperties;

/**
 * Not @Transactional on purpose: the files of a deleted track are removed only after the deletion commits,
 * so the test needs real commits. Everything it creates is removed in tearDown.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class TrackDeletionTest {

    private static final String LISTENER_EMAIL = "track-deletion@test.com";

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    ResonanceProperties props;

    private final List<String> createdTracks = new ArrayList<>();

    @AfterEach
    void tearDown() throws Exception {
        for (String id : createdTracks) {
            for (String path : storagePaths(id)) {
                Files.deleteIfExists(props.storageDir().resolve(path));
            }
            jdbc.update("delete from tracks where id = ?::uuid", id);
        }
        jdbc.update("delete from users where email = ?", LISTENER_EMAIL);
        String orphanAlbums = "from albums a where not exists (select 1 from tracks t where t.album_id = a.id)";
        for (String cover : jdbc.queryForList("select cover_path " + orphanAlbums + " and cover_path is not null",
                String.class)) {
            Files.deleteIfExists(props.storageDir().resolve(cover));
        }
        jdbc.update("delete " + orphanAlbums);
        jdbc.update("delete from artists a where not exists (select 1 from track_artists ta where ta.artist_id = a.id)"
                + " and not exists (select 1 from album_artists aa where aa.artist_id = a.id)");
    }

    private List<String> storagePaths(String trackId) {
        return jdbc.queryForList("select storage_path from audio_files where track_id = ?::uuid", String.class,
                trackId);
    }

    private String bearer(String url, String json) throws Exception {
        String body = mvc.perform(post(url).contentType(MediaType.APPLICATION_JSON).content(json))
                .andReturn().getResponse().getContentAsString();
        return "Bearer " + JsonPath.<String>read(body, "$.accessToken");
    }

    private String upload(String admin, String name) throws Exception {
        MockMultipartFile file = new MockMultipartFile("files", name, "application/octet-stream",
                new ClassPathResource("audio/" + name).getInputStream().readAllBytes());
        String body = mvc.perform(multipart("/api/admin/tracks").file(file).header("Authorization", admin))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(body, "$.imported[0].id");
        createdTracks.add(id);
        return id;
    }

    /** Moves the track into a new album of a new artist, so this test owns both. Returns {albumId, artistId}. */
    private String[] ownAlbumAndArtist(String trackId, String albumTitle, String artistName) {
        String album = jdbc.queryForObject("insert into albums (title) values (?) returning id::text", String.class,
                albumTitle);
        String artist = jdbc.queryForObject("insert into artists (name) values (?) returning id::text", String.class,
                artistName);
        jdbc.update("insert into album_artists (album_id, artist_id) values (?::uuid, ?::uuid)", album, artist);
        jdbc.update("update tracks set album_id = ?::uuid where id = ?::uuid", album, trackId);
        jdbc.update("delete from track_artists where track_id = ?::uuid", trackId);
        jdbc.update("insert into track_artists (track_id, artist_id, position) values (?::uuid, ?::uuid, 0)",
                trackId, artist);
        return new String[] {album, artist};
    }

    private int count(String table, String id) {
        return jdbc.queryForObject("select count(*) from " + table + " where id = ?::uuid", Integer.class, id);
    }

    @Test
    void deletingTheLastTrackOfAnAlbumRemovesTheEmptyAlbumAndArtist() throws Exception {
        String admin = bearer("/api/auth/login", """
                {"email": "admin@resonance.local", "password": "admin-test-password"}""");
        String track = upload(admin, "sine.mp3");
        String[] own = ownAlbumAndArtist(track, "Порожній альбом", "Виконавець без треків");

        mvc.perform(delete("/api/admin/tracks/" + track).header("Authorization", admin))
                .andExpect(status().isNoContent());

        assertThat(count("albums", own[0])).isZero();
        assertThat(count("artists", own[1])).isZero();
    }

    @Test
    void albumAndArtistWithOtherTracksStay() throws Exception {
        String admin = bearer("/api/auth/login", """
                {"email": "admin@resonance.local", "password": "admin-test-password"}""");
        String first = upload(admin, "sine.mp3");
        String second = upload(admin, "sine.flac");
        String[] own = ownAlbumAndArtist(first, "Альбом з двома треками", "Виконавець двох треків");
        jdbc.update("update tracks set album_id = ?::uuid where id = ?::uuid", own[0], second);
        jdbc.update("delete from track_artists where track_id = ?::uuid", second);
        jdbc.update("insert into track_artists (track_id, artist_id, position) values (?::uuid, ?::uuid, 0)",
                second, own[1]);

        mvc.perform(delete("/api/admin/tracks/" + first).header("Authorization", admin))
                .andExpect(status().isNoContent());

        assertThat(count("albums", own[0])).isOne();
        assertThat(count("artists", own[1])).isOne();
    }

    @Test
    void deleteRemovesFilesAndRenumbersPlaylists() throws Exception {
        String admin = bearer("/api/auth/login", """
                {"email": "admin@resonance.local", "password": "admin-test-password"}""");
        String listener = bearer("/api/auth/register", """
                {"username": "Слухач", "email": "%s", "password": "correct-horse-battery"}""".formatted(LISTENER_EMAIL));
        String mp3 = upload(admin, "sine.mp3");
        String flac = upload(admin, "sine.flac");
        Path mp3File = props.storageDir().resolve(storagePaths(mp3).get(0));
        assertThat(Files.exists(mp3File)).isTrue();

        String playlist = mvc.perform(post("/api/playlists").header("Authorization", listener)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"title\": \"P\"}"))
                .andReturn().getResponse().getContentAsString();
        String playlistId = JsonPath.read(playlist, "$.id");
        mvc.perform(patch("/api/playlists/" + playlistId + "/items").header("Authorization", listener)
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"version": 0, "operations": [
                                  {"type": "ADD", "trackId": "%s"},
                                  {"type": "ADD", "trackId": "%s"},
                                  {"type": "ADD", "trackId": "%s"}]}""".formatted(mp3, flac, mp3)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(1));

        mvc.perform(delete("/api/admin/tracks/" + mp3).header("Authorization", admin))
                .andExpect(status().isNoContent());

        mvc.perform(get("/api/tracks/" + mp3).header("Authorization", listener)).andExpect(status().isNotFound());
        mvc.perform(get("/api/playlists/" + playlistId).header("Authorization", listener))
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].position").value(0))
                .andExpect(jsonPath("$.items[0].track.id").value(flac))
                .andExpect(jsonPath("$.version").value(2));
        assertThat(Files.exists(mp3File)).isFalse();
    }
}
