package ua.kpi.resonance.streaming;

import java.util.Arrays;
import jakarta.persistence.EntityManager;
import org.springframework.jdbc.core.JdbcTemplate;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.io.InputStream;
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
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.catalog.Album;
import ua.kpi.resonance.catalog.AlbumRepository;
import ua.kpi.resonance.catalog.dto.TrackDto;
import ua.kpi.resonance.media.AudioFileEntity;
import ua.kpi.resonance.media.AudioFileRepository;
import ua.kpi.resonance.media.MediaStorage;
import ua.kpi.resonance.media.TrackImportService;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class StreamControllerTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    TrackImportService importer;

    @Autowired
    AudioFileRepository audioFiles;

    @Autowired
    AlbumRepository albums;

    @Autowired
    MediaStorage storage;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    EntityManager entityManager;

    private String audioPath;

    private String token;
    private String bearer;
    private UUID fileId;
    private UUID albumId;
    private long size;
    private String coverPath;

    @BeforeEach
    void setUp() throws Exception {
        String body = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("""
                        {"username": "Стример", "email": "stream@test.com", "password": "correct-horse-battery"}"""))
                .andReturn().getResponse().getContentAsString();
        token = JsonPath.read(body, "$.accessToken");
        bearer = "Bearer " + token;
        TrackDto dto;
        try (InputStream in = new ClassPathResource("audio/sine.mp3").getInputStream()) {
            dto = importer.importFile(in, "sine.mp3");
        }
        fileId = dto.files().get(0).id();
        albumId = dto.album().id();
        size = dto.files().get(0).sizeBytes();
        audioPath = audioFiles.findById(fileId).orElseThrow().getStoragePath();
    }

    @AfterEach
    void removeCover() {
        storage.delete(audioPath);
        if (coverPath != null) {
            storage.delete(coverPath);
        }
    }

    private MvcResult stream(String range, int expectedStatus) throws Exception {
        var request = get("/api/stream/" + fileId).header("Authorization", bearer);
        if (range != null) {
            request = request.header("Range", range);
        }
        return mvc.perform(request).andExpect(status().is(expectedStatus)).andReturn();
    }

    @Test
    void fullFile() throws Exception {
        MvcResult result = stream(null, 200);

        assertThat(result.getResponse().getContentAsByteArray()).hasSize((int) size);
        assertThat(result.getResponse().getHeader("Accept-Ranges")).isEqualTo("bytes");
        assertThat(result.getResponse().getContentType()).isEqualTo("audio/mpeg");
    }

    @Test
    void rangeFirst100() throws Exception {
        MvcResult result = stream("bytes=0-99", 206);

        assertThat(result.getResponse().getContentAsByteArray()).hasSize(100);
        assertThat(result.getResponse().getHeader("Content-Range")).isEqualTo("bytes 0-99/" + size);
        assertThat(result.getResponse().getHeader("Accept-Ranges")).isEqualTo("bytes");
    }

    @Test
    void openEndedRange() throws Exception {
        MvcResult result = stream("bytes=500-", 206);

        assertThat(result.getResponse().getContentAsByteArray()).hasSize((int) size - 500);
        assertThat(result.getResponse().getHeader("Content-Range"))
                .isEqualTo("bytes 500-" + (size - 1) + "/" + size);
    }

    @Test
    void suffixRange() throws Exception {
        MvcResult result = stream("bytes=-500", 206);

        assertThat(result.getResponse().getContentAsByteArray()).hasSize(500);
        assertThat(result.getResponse().getHeader("Content-Range"))
                .isEqualTo("bytes " + (size - 500) + "-" + (size - 1) + "/" + size);
    }

    @Test
    void unsatisfiableRange() throws Exception {
        mvc.perform(get("/api/stream/" + fileId).header("Authorization", bearer)
                        .header("Range", "bytes=" + (size + 10) + "-"))
                .andExpect(status().isRequestedRangeNotSatisfiable())
                .andExpect(jsonPath("$.code").value("RANGE_NOT_SATISFIABLE"));
    }

    @Test
    void malformedRangeDoesNotFail() throws Exception {
        mvc.perform(get("/api/stream/" + fileId).header("Authorization", bearer).header("Range", "bytes=abc"))
                .andExpect(status().is4xxClientError());
    }

    @Test
    void tokenInQuery() throws Exception {
        mvc.perform(get("/api/stream/" + fileId).param("token", token)).andExpect(status().isOk());
        mvc.perform(get("/api/stream/" + fileId)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/tracks").param("token", token)).andExpect(status().isUnauthorized());
    }

    @Test
    void unknownFile() throws Exception {
        mvc.perform(get("/api/stream/" + UUID.randomUUID()).header("Authorization", bearer))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    void fileMissingOnDiskIs404() throws Exception {
        AudioFileEntity file = audioFiles.findById(fileId).orElseThrow();
        storage.delete(file.getStoragePath());

        mvc.perform(get("/api/stream/" + fileId).header("Authorization", bearer))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    void coverServedWithCache() throws Exception {
        coverPath = storage.saveCover(new byte[] {(byte) 0x89, 'P', 'N', 'G', 1, 2, 3}, "image/png");
        Album album = albums.findById(albumId).orElseThrow();
        album.setCoverPath(coverPath);
        albums.flush();

        mvc.perform(get("/api/covers/" + albumId).header("Authorization", bearer))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/png"))
                .andExpect(header().string("Cache-Control", "max-age=86400"));
        mvc.perform(get("/api/covers/" + albumId).param("token", token)).andExpect(status().isOk());
    }

    @Test
    void coverMissingIs404() throws Exception {
        mvc.perform(get("/api/covers/" + albumId).header("Authorization", bearer))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
        mvc.perform(get("/api/covers/" + UUID.randomUUID()).header("Authorization", bearer))
                .andExpect(status().isNotFound());
    }

    @Test
    void rangeCheckUsesRealFileLength() throws Exception {
        entityManager.flush();
        jdbc.update("UPDATE audio_files SET size_bytes = size_bytes + 1000 WHERE id = ?", fileId);
        entityManager.clear();

        mvc.perform(get("/api/stream/" + fileId).header("Authorization", bearer)
                        .header("Range", "bytes=" + (size + 10) + "-"))
                .andExpect(status().isRequestedRangeNotSatisfiable())
                .andExpect(jsonPath("$.code").value("RANGE_NOT_SATISFIABLE"));
    }

    @Test
    void rangeBytesMatchFile() throws Exception {
        byte[] original = new ClassPathResource("audio/sine.mp3").getContentAsByteArray();

        assertThat(stream("bytes=10-" + (size + 1000), 206).getResponse().getContentAsByteArray())
                .isEqualTo(Arrays.copyOfRange(original, 10, original.length));
        assertThat(stream("bytes=0-", 206).getResponse().getContentAsByteArray()).isEqualTo(original);
        assertThat(stream("bytes=0-0", 206).getResponse().getContentAsByteArray()).containsExactly(original[0]);
    }
}
