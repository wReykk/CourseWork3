package ua.kpi.resonance.playerstate;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.Collections;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class PlayerStateControllerTest {

    private static final String TRACK = "11111111-1111-1111-1111-111111111111";

    @Autowired
    MockMvc mvc;

    private String bearer;

    @BeforeEach
    void login() throws Exception {
        String body = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("""
                        {"username": "Слухач", "email": "player@test.com", "password": "correct-horse-battery"}"""))
                .andReturn().getResponse().getContentAsString();
        bearer = "Bearer " + JsonPath.<String>read(body, "$.accessToken");
    }

    private ResultActions save(double volume) throws Exception {
        String body = """
                {"currentItem": {"kind": "CATALOG", "trackId": "%s", "localPath": null, "title": "Пісня"},
                 "positionSec": 42.5, "volume": %s, "shuffle": true, "repeatMode": "ONE",
                 "queue": [
                   {"kind": "CATALOG", "trackId": "%s", "localPath": null, "title": "Пісня"},
                   {"kind": "LOCAL", "trackId": null, "localPath": "C:/Music/a.mp3", "title": "Локальна"}],
                 "eq": {"enabled": true, "presetId": null, "preampDb": -3,
                        "bandGains": [1,2,3,4,5,6,7,8,9,10]}}""".formatted(TRACK, volume, TRACK);
        return mvc.perform(put("/api/me/player-state").header("Authorization", bearer)
                .contentType(MediaType.APPLICATION_JSON).content(body));
    }

    @Test
    void emptyStateIs204() throws Exception {
        mvc.perform(get("/api/me/player-state").header("Authorization", bearer))
                .andExpect(status().isNoContent());
    }

    @Test
    void roundTrip() throws Exception {
        save(0.75).andExpect(status().isOk());
        save(0.5).andExpect(status().isOk());

        mvc.perform(get("/api/me/player-state").header("Authorization", bearer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.currentItem.kind").value("CATALOG"))
                .andExpect(jsonPath("$.currentItem.trackId").value(TRACK))
                .andExpect(jsonPath("$.positionSec").value(42.5))
                .andExpect(jsonPath("$.volume").value(0.5))
                .andExpect(jsonPath("$.shuffle").value(true))
                .andExpect(jsonPath("$.repeatMode").value("ONE"))
                .andExpect(jsonPath("$.queue.length()").value(2))
                .andExpect(jsonPath("$.queue[1].kind").value("LOCAL"))
                .andExpect(jsonPath("$.queue[1].localPath").value("C:/Music/a.mp3"))
                .andExpect(jsonPath("$.queue[1].title").value("Локальна"))
                .andExpect(jsonPath("$.eq.enabled").value(true))
                .andExpect(jsonPath("$.eq.preampDb").value(-3.0))
                .andExpect(jsonPath("$.eq.bandGains.length()").value(10))
                .andExpect(jsonPath("$.eq.bandGains[9]").value(10.0))
                .andExpect(jsonPath("$.updatedAt").exists());
    }

    @Test
    void volumeOutOfRange() throws Exception {
        save(1.5).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        save(-0.1).andExpect(status().isBadRequest());
    }

    private ResultActions putRaw(String body) throws Exception {
        return mvc.perform(put("/api/me/player-state").header("Authorization", bearer)
                .contentType(MediaType.APPLICATION_JSON).content(body));
    }

    @Test
    void catalogItemNeedsTrackId() throws Exception {
        putRaw("""
                {"positionSec": 0, "volume": 1, "shuffle": false, "repeatMode": "OFF",
                 "queue": [{"kind": "CATALOG", "title": "Без id"}]}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        putRaw("""
                {"positionSec": 0, "volume": 1, "shuffle": false, "repeatMode": "OFF",
                 "queue": [{"kind": "STREAM", "localPath": "a.mp3"}]}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void eqGainOutOfRange() throws Exception {
        putRaw("""
                {"positionSec": 0, "volume": 1, "shuffle": false, "repeatMode": "OFF",
                 "eq": {"enabled": true, "preampDb": 0, "bandGains": [0,0,0,0,0,0,0,0,0,13]}}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    void upNextRoundTrip() throws Exception {
        putRaw("""
                {"positionSec": 0, "volume": 1, "shuffle": false, "repeatMode": "OFF",
                 "queue": [{"kind": "LOCAL", "localPath": "C:/Music/a.mp3", "title": "Список"}],
                 "upNext": [{"kind": "CATALOG", "trackId": "%s", "title": "Наступна"},
                            {"kind": "LOCAL", "localPath": "C:/Music/b.mp3", "title": "Потім"}]}"""
                .formatted(TRACK))
                .andExpect(status().isOk());

        mvc.perform(get("/api/me/player-state").header("Authorization", bearer))
                .andExpect(jsonPath("$.upNext.length()").value(2))
                .andExpect(jsonPath("$.upNext[0].trackId").value(TRACK))
                .andExpect(jsonPath("$.upNext[1].localPath").value("C:/Music/b.mp3"));
    }

    @Test
    void missingUpNextIsEmpty() throws Exception {
        save(1).andExpect(status().isOk());

        mvc.perform(get("/api/me/player-state").header("Authorization", bearer))
                .andExpect(jsonPath("$.upNext.length()").value(0));
    }

    @Test
    void upNextItemsAreChecked() throws Exception {
        putRaw("""
                {"positionSec": 0, "volume": 1, "shuffle": false, "repeatMode": "OFF",
                 "upNext": [{"kind": "CATALOG", "title": "Без id"}]}""")
                .andExpect(status().isBadRequest());
    }

    @Test
    void queueTooLong() throws Exception {
        String item = "{\"kind\": \"LOCAL\", \"localPath\": \"a.mp3\", \"title\": \"x\"}";
        String queue = String.join(",", Collections.nCopies(1001, item));
        mvc.perform(put("/api/me/player-state").header("Authorization", bearer)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"positionSec\": 0, \"volume\": 1, \"shuffle\": false, \"repeatMode\": \"OFF\","
                                + " \"queue\": [" + queue + "]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }
}
