package ua.kpi.resonance.library;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.catalog.Track;
import ua.kpi.resonance.catalog.TestCatalogFactory;
import ua.kpi.resonance.media.format.AudioFormat;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class LibraryControllerTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    TestCatalogFactory factory;

    @Autowired
    JdbcTemplate jdbc;

    private String bearer;

    @BeforeEach
    void login() throws Exception {
        String body = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("""
                        {"username": "Слухач", "email": "library@test.com", "password": "correct-horse-battery"}"""))
                .andReturn().getResponse().getContentAsString();
        bearer = "Bearer " + JsonPath.<String>read(body, "$.accessToken");
    }

    private ResultActions getJson(String path) throws Exception {
        return mvc.perform(get(path).header("Authorization", bearer));
    }

    private ResultActions like(UUID trackId) throws Exception {
        return mvc.perform(put("/api/me/likes/" + trackId).header("Authorization", bearer));
    }

    private ResultActions listen(UUID trackId, int listenedSec) throws Exception {
        return mvc.perform(post("/api/me/history").header("Authorization", bearer)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"trackId\": \"%s\", \"listenedSec\": %d}".formatted(trackId, listenedSec)));
    }

    private long playCount(UUID trackId) {
        return jdbc.queryForObject("SELECT play_count FROM tracks WHERE id = ?", Long.class, trackId);
    }

    @Test
    void likeIsIdempotent() throws Exception {
        Track track = factory.track("One", "Artist", "Album", AudioFormat.MP3);

        like(track.getId()).andExpect(status().isNoContent());
        like(track.getId()).andExpect(status().isNoContent());

        getJson("/api/me/likes")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].id").value(track.getId().toString()))
                .andExpect(jsonPath("$.items[0].liked").value(true));
    }

    @Test
    void likesAreNewestFirst() throws Exception {
        Track first = factory.track("First", "Artist", "Album", AudioFormat.MP3);
        Track second = factory.track("Second", "Artist", "Album", AudioFormat.MP3);
        like(first.getId());
        Thread.sleep(5);
        like(second.getId());

        getJson("/api/me/likes?page=0&size=1")
                .andExpect(jsonPath("$.total").value(2))
                .andExpect(jsonPath("$.size").value(1))
                .andExpect(jsonPath("$.items[0].title").value("Second"));
    }

    @Test
    void unlikeIsIdempotent() throws Exception {
        Track track = factory.track("One", "Artist", "Album", AudioFormat.MP3);
        like(track.getId());

        mvc.perform(delete("/api/me/likes/" + track.getId()).header("Authorization", bearer))
                .andExpect(status().isNoContent());
        mvc.perform(delete("/api/me/likes/" + track.getId()).header("Authorization", bearer))
                .andExpect(status().isNoContent());

        getJson("/api/me/likes").andExpect(jsonPath("$.total").value(0));
    }

    @Test
    void likedFlagInCatalog() throws Exception {
        Track track = factory.track("One", "Artist", "Album", AudioFormat.MP3);
        getJson("/api/tracks/" + track.getId()).andExpect(jsonPath("$.liked").value(false));

        like(track.getId());

        getJson("/api/tracks/" + track.getId()).andExpect(jsonPath("$.liked").value(true));
    }

    @Test
    void historyOrderAndLimit() throws Exception {
        Track a = factory.track("A", "Artist", "Album", AudioFormat.MP3);
        Track b = factory.track("B", "Artist", "Album", AudioFormat.MP3);
        Track c = factory.track("C", "Artist", "Album", AudioFormat.MP3);
        for (Track t : new Track[] {a, b, c}) {
            listen(t.getId(), 10).andExpect(status().isCreated());
            Thread.sleep(5);
        }

        getJson("/api/me/history?limit=2")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].track.title").value("C"))
                .andExpect(jsonPath("$[1].track.title").value("B"))
                .andExpect(jsonPath("$[0].listenedSec").value(10))
                .andExpect(jsonPath("$[0].playedAt").exists());
        getJson("/api/me/history").andExpect(jsonPath("$.length()").value(3));
    }

    @Test
    void playCountOnlyForRealListen() throws Exception {
        Track shortTrack = factory.track("Short", "Artist", "Album", AudioFormat.MP3, 2);
        Track longTrack = factory.track("Long", "Artist", "Album", AudioFormat.MP3);

        listen(shortTrack.getId(), 0).andExpect(status().isCreated());
        assertThat(playCount(shortTrack.getId())).isZero();
        listen(shortTrack.getId(), 1).andExpect(status().isCreated());
        assertThat(playCount(shortTrack.getId())).isEqualTo(1);

        listen(longTrack.getId(), 29).andExpect(status().isCreated());
        assertThat(playCount(longTrack.getId())).isZero();
        listen(longTrack.getId(), 30).andExpect(status().isCreated());
        assertThat(playCount(longTrack.getId())).isEqualTo(1);
    }

    @Test
    void unknownTrack() throws Exception {
        UUID missing = UUID.randomUUID();

        like(missing).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("NOT_FOUND"));
        listen(missing, 10).andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    void invalidListenRequest() throws Exception {
        Track track = factory.track("One", "Artist", "Album", AudioFormat.MP3);

        listen(track.getId(), -1).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        mvc.perform(post("/api/me/history").header("Authorization", bearer)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"listenedSec\": 5}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    void zeroSecondsNeverCount() throws Exception {
        Track empty = factory.track("Zero", "Artist", "Album", AudioFormat.MP3, 0);
        Track tiny = factory.track("Tiny", "Artist", "Album", AudioFormat.MP3, 1);

        listen(empty.getId(), 0).andExpect(status().isCreated());
        listen(tiny.getId(), 0).andExpect(status().isCreated());
        assertThat(playCount(empty.getId())).isZero();
        assertThat(playCount(tiny.getId())).isZero();
        listen(tiny.getId(), 1).andExpect(status().isCreated());
        assertThat(playCount(tiny.getId())).isEqualTo(1);
    }

    @Test
    void listenedSecHasUpperBound() throws Exception {
        Track track = factory.track("Day", "Artist", "Album", AudioFormat.MP3);

        listen(track.getId(), 24 * 3600 + 1).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }
}
