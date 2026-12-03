package ua.kpi.resonance.playlist;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import ua.kpi.resonance.catalog.TrackRepository;
import ua.kpi.resonance.catalog.Track;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.io.InputStream;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.catalog.dto.TrackDto;
import ua.kpi.resonance.media.AudioFileEntity;
import ua.kpi.resonance.media.AudioFileRepository;
import ua.kpi.resonance.media.MediaStorage;
import ua.kpi.resonance.media.TrackImportService;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class PlaylistControllerTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    TrackImportService importer;

    @Autowired
    AudioFileRepository audioFiles;

    @Autowired
    MediaStorage storage;

    @Autowired
    TrackRepository trackRepository;

    @Autowired
    PlaylistItemRepository playlistItems;

    private String bearer;
    private final List<String> importedPaths = new ArrayList<>();

    @BeforeEach
    void login() throws Exception {
        bearer = register("Слухач", "pl@test.com");
    }

    @AfterEach
    void removeImportedFiles() throws Exception {
        for (String path : importedPaths) {
            Files.deleteIfExists(storage.resolve(path));
        }
    }

    private String register(String name, String email) throws Exception {
        String body = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("""
                        {"username": "%s", "email": "%s", "password": "correct-horse-battery"}"""
                        .formatted(name, email)))
                .andReturn().getResponse().getContentAsString();
        return "Bearer " + JsonPath.<String>read(body, "$.accessToken");
    }

    private TrackDto importTrack(String fixture) throws Exception {
        TrackDto dto;
        try (InputStream in = new ClassPathResource("audio/" + fixture).getInputStream()) {
            dto = importer.importFile(in, fixture);
        }
        for (var file : dto.files()) {
            AudioFileEntity entity = audioFiles.findById(file.id()).orElseThrow();
            importedPaths.add(entity.getStoragePath());
        }
        return dto;
    }

    private ResultActions send(MockHttpServletRequestBuilder request, String auth, String json) throws Exception {
        var builder = request.header("Authorization", auth);
        if (json != null) {
            builder = builder.contentType(MediaType.APPLICATION_JSON).content(json);
        }
        return mvc.perform(builder);
    }

    private String createPlaylist(String auth, String json) throws Exception {
        String body = send(post("/api/playlists"), auth, json).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.id");
    }

    private ResultActions addTracks(String id, long version, String auth, UUID... trackIds) throws Exception {
        StringBuilder ops = new StringBuilder();
        for (UUID t : trackIds) {
            ops.append(ops.length() == 0 ? "" : ",").append("{\"type\":\"ADD\",\"trackId\":\"" + t + "\"}");
        }
        return send(patch("/api/playlists/" + id + "/items"), auth,
                "{\"version\":" + version + ",\"operations\":[" + ops + "]}");
    }

    @Test
    void defaultTitle() throws Exception {
        String first = createPlaylist(bearer, "{\"title\": \"\"}");
        String second = createPlaylist(bearer, "{}");

        send(get("/api/playlists/" + first), bearer, null).andExpect(jsonPath("$.title").value("Мій плейлист №1"));
        send(get("/api/playlists/" + second), bearer, null).andExpect(jsonPath("$.title").value("Мій плейлист №2"));
        send(get("/api/playlists"), bearer, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));
    }

    @Test
    void createReturnsDto() throws Exception {
        send(post("/api/playlists"), bearer, "{\"title\":\"Ранок\",\"description\":\"бадьоре\"}")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Ранок"))
                .andExpect(jsonPath("$.description").value("бадьоре"))
                .andExpect(jsonPath("$.isPublic").value(false))
                .andExpect(jsonPath("$.version").value(0))
                .andExpect(jsonPath("$.totalDurationSec").value(0))
                .andExpect(jsonPath("$.items.length()").value(0));
        send(post("/api/playlists"), bearer, "{\"title\":\"" + "x".repeat(101) + "\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    void updateAndDelete() throws Exception {
        String id = createPlaylist(bearer, "{\"title\":\"Старе\"}");

        send(patch("/api/playlists/" + id), bearer, "{\"title\":\"Нове\",\"isPublic\":true,\"version\":0}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Нове"))
                .andExpect(jsonPath("$.isPublic").value(true))
                .andExpect(jsonPath("$.version").value(1));
        send(patch("/api/playlists/" + id), bearer, "{\"title\":\"Знову\",\"version\":0}")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("VERSION_CONFLICT"));
        send(patch("/api/playlists/" + id), bearer, "{\"title\":\"\",\"version\":1}")
                .andExpect(status().isBadRequest());

        send(delete("/api/playlists/" + id), bearer, null).andExpect(status().isNoContent());
        send(get("/api/playlists/" + id), bearer, null).andExpect(status().isNotFound());
    }

    @Test
    void itemOperationsOverHttp() throws Exception {
        TrackDto mp3 = importTrack("sine.mp3");
        String id = createPlaylist(bearer, "{\"title\":\"P\"}");

        addTracks(id, 0, bearer, mp3.id(), mp3.id()).andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(1))
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.items[1].position").value(1))
                .andExpect(jsonPath("$.items[0].track.id").value(mp3.id().toString()));
        addTracks(id, 0, bearer, mp3.id()).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("VERSION_CONFLICT"));
        send(patch("/api/playlists/" + id + "/items"), bearer,
                "{\"version\":1,\"operations\":[{\"type\":\"REMOVE\",\"itemId\":\"" + UUID.randomUUID() + "\"}]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        send(patch("/api/playlists/" + id + "/items"), bearer,
                "{\"version\":1,\"operations\":[{\"type\":\"NOPE\"}]}").andExpect(status().isBadRequest());
        send(patch("/api/playlists/" + id + "/items"), bearer, "{\"version\":1,\"operations\":[null]}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        send(get("/api/playlists/" + id), bearer, null).andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.version").value(1));
    }

    private static final String LOCAL_ITEM = """
            {"type":"ADD","local":{"path":"C:/Music/Mitski/Nobody.mp3","title":"Nobody","artist":"Mitski",
             "durationSec":193,"format":"MP3"}}""";

    @Test
    void localFileInAPlaylist() throws Exception {
        TrackDto mp3 = importTrack("sine.mp3");
        String id = createPlaylist(bearer, "{\"title\":\"Змішаний\"}");

        send(patch("/api/playlists/" + id + "/items"), bearer, "{\"version\":0,\"operations\":["
                + "{\"type\":\"ADD\",\"trackId\":\"" + mp3.id() + "\"}," + LOCAL_ITEM + "]}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.items[0].track.id").value(mp3.id().toString()))
                .andExpect(jsonPath("$.items[0].local").doesNotExist())
                .andExpect(jsonPath("$.items[1].track").doesNotExist())
                .andExpect(jsonPath("$.items[1].local.path").value("C:/Music/Mitski/Nobody.mp3"))
                .andExpect(jsonPath("$.items[1].local.title").value("Nobody"))
                .andExpect(jsonPath("$.items[1].local.format").value("MP3"))
                .andExpect(jsonPath("$.totalDurationSec").value(2 + 193));

        send(get("/api/playlists/" + id), bearer, null).andExpect(jsonPath("$.items[1].local.artist").value("Mitski"));
        String m3u = send(get("/api/playlists/" + id + "/export.m3u"), bearer, null)
                .andReturn().getResponse().getContentAsString();
        assertThat(m3u).contains("#EXTINF:193,Mitski - Nobody\nC:/Music/Mitski/Nobody.mp3");
    }

    @Test
    void addNeedsExactlyOneOfTrackAndLocalFile() throws Exception {
        TrackDto mp3 = importTrack("sine.mp3");
        String id = createPlaylist(bearer, "{\"title\":\"P\"}");

        send(patch("/api/playlists/" + id + "/items"), bearer, "{\"version\":0,\"operations\":[{\"type\":\"ADD\"}]}")
                .andExpect(status().isBadRequest());
        send(patch("/api/playlists/" + id + "/items"), bearer, "{\"version\":0,\"operations\":[{\"type\":\"ADD\","
                + "\"trackId\":\"" + mp3.id() + "\",\"local\":{\"path\":\"a.mp3\",\"title\":\"a\",\"artist\":\"b\","
                + "\"durationSec\":1,\"format\":\"MP3\"}}]}")
                .andExpect(status().isBadRequest());
        send(patch("/api/playlists/" + id + "/items"), bearer, "{\"version\":0,\"operations\":[{\"type\":\"ADD\","
                + "\"local\":{\"path\":\" \",\"title\":\"a\",\"artist\":\"b\",\"durationSec\":1,\"format\":\"MP3\"}}]}")
                .andExpect(status().isBadRequest());
        send(get("/api/playlists/" + id), bearer, null).andExpect(jsonPath("$.items.length()").value(0));
    }

    @Test
    void foreignPlaylistIs404() throws Exception {
        String id = createPlaylist(bearer, "{\"title\":\"Моє\"}");
        String stranger = register("Чужий", "stranger-pl@test.com");

        send(get("/api/playlists/" + id), stranger, null).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
        send(patch("/api/playlists/" + id), stranger, "{\"title\":\"x\",\"version\":0}")
                .andExpect(status().isNotFound());
        send(delete("/api/playlists/" + id), stranger, null).andExpect(status().isNotFound());
        send(patch("/api/playlists/" + id + "/items"), stranger, "{\"version\":0,\"operations\":[]}")
                .andExpect(status().isNotFound());
        send(get("/api/playlists/" + id + "/export.m3u"), stranger, null).andExpect(status().isNotFound());
        send(get("/api/playlists"), stranger, null).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void exportM3u() throws Exception {
        TrackDto mp3 = importTrack("sine.mp3");
        TrackDto flac = importTrack("sine.flac");
        String id = createPlaylist(bearer, "{\"title\":\"Експорт\"}");
        addTracks(id, 0, bearer, mp3.id(), flac.id()).andExpect(status().isOk());

        MvcResult result = send(get("/api/playlists/" + id + "/export.m3u"), bearer, null)
                .andExpect(status().isOk()).andReturn();
        String body = result.getResponse().getContentAsString();

        assertThat(result.getResponse().getContentType()).startsWith("audio/x-mpegurl");
        assertThat(body).startsWith("#EXTM3U");
        assertThat(body.split("#EXTINF:2,", -1)).hasSize(3);
        assertThat(body.split("#EXTALB-QUALITY:lossless", -1)).hasSize(2);
        assertThat(body).contains("http://localhost/api/stream/" + mp3.files().get(0).id());
        assertThat(body).contains("http://localhost/api/stream/" + flac.files().get(0).id());
    }

    @Test
    void totalDuration() throws Exception {
        TrackDto mp3 = importTrack("sine.mp3");
        TrackDto flac = importTrack("sine.flac");
        String id = createPlaylist(bearer, "{\"title\":\"Тривалість\"}");

        addTracks(id, 0, bearer, mp3.id(), flac.id()).andExpect(status().isOk())
                .andExpect(jsonPath("$.totalDurationSec").value(4));
        send(get("/api/playlists"), bearer, null).andExpect(jsonPath("$[0].trackCount").value(2))
                .andExpect(jsonPath("$[0].coverUrl").doesNotExist());
    }

    @Test
    void missingVersionOrPositionIsRejected() throws Exception {
        TrackDto mp3 = importTrack("sine.mp3");
        String id = createPlaylist(bearer, "{\"title\":\"Поля\"}");

        send(patch("/api/playlists/" + id + "/items"), bearer,
                "{\"operations\":[{\"type\":\"ADD\",\"trackId\":\"" + mp3.id() + "\"}]}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        send(patch("/api/playlists/" + id), bearer, "{\"title\":\"Інша\"}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

        String body = addTracks(id, 0, bearer, mp3.id(), mp3.id()).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String itemId = JsonPath.read(body, "$.items[0].id");
        send(patch("/api/playlists/" + id + "/items"), bearer,
                "{\"version\":1,\"operations\":[{\"type\":\"MOVE\",\"itemId\":\"" + itemId + "\"}]}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        send(get("/api/playlists/" + id), bearer, null).andExpect(jsonPath("$.items[0].id").value(itemId));
    }

    @Test
    void tooManyOperationsInOneRequest() throws Exception {
        TrackDto mp3 = importTrack("sine.mp3");
        String id = createPlaylist(bearer, "{\"title\":\"Багато\"}");
        UUID[] ids = new UUID[1001];
        Arrays.fill(ids, mp3.id());

        addTracks(id, 0, bearer, ids).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    void deletePlaylistWithItems() throws Exception {
        TrackDto mp3 = importTrack("sine.mp3");
        String id = createPlaylist(bearer, "{\"title\":\"Повний\"}");
        addTracks(id, 0, bearer, mp3.id(), mp3.id()).andExpect(status().isOk());

        send(delete("/api/playlists/" + id), bearer, null).andExpect(status().isNoContent());

        send(get("/api/playlists/" + id), bearer, null).andExpect(status().isNotFound());
        assertThat(playlistItems.findOrdered(UUID.fromString(id))).isEmpty();
    }

    @Test
    void m3uExportKeepsTagsOnOneLine() throws Exception {
        TrackDto mp3 = importTrack("sine.mp3");
        Track track = trackRepository.findById(mp3.id()).orElseThrow();
        track.setTitle("Перший\n#EXTINF:666,Підробка\r\nhttp://evil/x.mp3");
        trackRepository.saveAndFlush(track);
        String id = createPlaylist(bearer, "{\"title\":\"Рядки\"}");
        addTracks(id, 0, bearer, mp3.id()).andExpect(status().isOk());

        String body = send(get("/api/playlists/" + id + "/export.m3u"), bearer, null)
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);

        assertThat(body.split("\n")).hasSize(3);
        assertThat(body).doesNotContain("\n#EXTINF:666").doesNotContain("\nhttp://evil");
    }
}
