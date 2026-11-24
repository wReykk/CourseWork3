package ua.kpi.resonance.playlist;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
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
class PlaylistImportTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    TrackImportService importer;

    @Autowired
    AudioFileRepository audioFiles;

    @Autowired
    MediaStorage storage;

    private String bearer;
    private final List<String> importedPaths = new ArrayList<>();

    @BeforeEach
    void login() throws Exception {
        String body = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("""
                        {"username": "Імпортер", "email": "m3u@test.com", "password": "correct-horse-battery"}"""))
                .andReturn().getResponse().getContentAsString();
        bearer = "Bearer " + JsonPath.<String>read(body, "$.accessToken");
    }

    @AfterEach
    void removeImportedFiles() throws Exception {
        for (String path : importedPaths) {
            Files.deleteIfExists(storage.resolve(path));
        }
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

    private ResultActions upload(String fileName, String m3u, String title) throws Exception {
        var request = multipart("/api/playlists/import")
                .file(new MockMultipartFile("file", fileName, "audio/x-mpegurl", m3u.getBytes(StandardCharsets.UTF_8)))
                .header("Authorization", bearer);
        if (title != null) {
            request.param("title", title);
        }
        return mvc.perform(request);
    }

    @Test
    void exportedPlaylistImportsBack() throws Exception {
        TrackDto mp3 = importTrack("sine.mp3");
        TrackDto flac = importTrack("sine.flac");
        String created = mvc.perform(post("/api/playlists").header("Authorization", bearer)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"title\":\"Оригінал\"}"))
                .andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(created, "$.id");
        mvc.perform(patch("/api/playlists/" + id + "/items").header("Authorization", bearer)
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"version":0,"operations":[{"type":"ADD","trackId":"%s"},{"type":"ADD","trackId":"%s"}]}"""
                        .formatted(flac.id(), mp3.id())))
                .andExpect(status().isOk());
        String exported = mvc.perform(get("/api/playlists/" + id + "/export.m3u").header("Authorization", bearer))
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);

        upload("Оригінал.m3u", exported, "Копія")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.playlist.title").value("Копія"))
                .andExpect(jsonPath("$.playlist.items.length()").value(2))
                .andExpect(jsonPath("$.playlist.items[0].track.id").value(flac.id().toString()))
                .andExpect(jsonPath("$.playlist.items[1].track.id").value(mp3.id().toString()))
                .andExpect(jsonPath("$.skipped.length()").value(0));
    }

    @Test
    void matchesByExtinfAndFileName() throws Exception {
        TrackDto mp3 = importTrack("sine.mp3");
        String artist = mp3.artists().isEmpty() ? "Хтось" : mp3.artists().get(0).name();
        String m3u = "\uFEFF#EXTM3U\r\n"
                + "#EXTINF:2," + artist + " - " + mp3.title().toUpperCase() + "\r\n"
                + "C:\\Music\\renamed-file.mp3\r\n"
                + "\r\n"
                + "D:\\Other\\" + mp3.title() + ".flac\r\n"
                + "#EXTINF:100,Невідомий - Немає такої пісні\r\n"
                + "https://example.com/missing.mp3\r\n";

        upload("Мікс з ПК.m3u8", m3u, null)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.playlist.title").value("Мікс з ПК"))
                .andExpect(jsonPath("$.playlist.items.length()").value(2))
                .andExpect(jsonPath("$.playlist.items[0].track.id").value(mp3.id().toString()))
                .andExpect(jsonPath("$.playlist.items[1].track.id").value(mp3.id().toString()))
                .andExpect(jsonPath("$.skipped.length()").value(1))
                .andExpect(jsonPath("$.skipped[0]").value("Невідомий - Немає такої пісні"));
    }

    @Test
    void unknownStreamUrlIsSkipped() throws Exception {
        upload("x.m3u", "#EXTM3U\nhttp://other-host/api/stream/00000000-0000-0000-0000-000000000000\n", null)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.playlist.items.length()").value(0))
                .andExpect(jsonPath("$.skipped[0]")
                        .value("http://other-host/api/stream/00000000-0000-0000-0000-000000000000"));
    }

    @Test
    void fileWithoutEntriesIsRejected() throws Exception {
        upload("empty.m3u", "#EXTM3U\n# just a comment\n", null)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        mvc.perform(get("/api/playlists").header("Authorization", bearer))
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void blankFileNameGetsDefaultTitle() throws Exception {
        TrackDto mp3 = importTrack("sine.mp3");
        upload("", "/music/" + mp3.title() + ".mp3\n", "   ")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.playlist.title").value("Мій плейлист №1"));
    }

    @Test
    void requiresLogin() throws Exception {
        mvc.perform(multipart("/api/playlists/import")
                        .file(new MockMultipartFile("file", "a.m3u", "audio/x-mpegurl", "a.mp3\n".getBytes())))
                .andExpect(status().isUnauthorized());
    }
}
