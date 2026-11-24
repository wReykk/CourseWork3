package ua.kpi.resonance.admin;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.UUID;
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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class CatalogAdminControllerTest {

    @Autowired
    MockMvc mvc;

    private String admin;
    private String listener;

    @BeforeEach
    void login() throws Exception {
        String adminBody = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("""
                        {"email": "admin@resonance.local", "password": "admin-test-password"}"""))
                .andReturn().getResponse().getContentAsString();
        admin = "Bearer " + JsonPath.<String>read(adminBody, "$.accessToken");
        String body = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("""
                        {"username": "Слухач", "email": "catalog-admin@test.com", "password": "correct-horse-battery"}"""))
                .andReturn().getResponse().getContentAsString();
        listener = "Bearer " + JsonPath.<String>read(body, "$.accessToken");
    }

    /** Uploads sine.mp3 (tags: «Тестовий трек», «Тест Виконавець», album «Тест Альбом», Rock) and returns its JSON. */
    private String uploadMp3() throws Exception {
        MockMultipartFile file = new MockMultipartFile("files", "sine.mp3", "application/octet-stream",
                new ClassPathResource("audio/sine.mp3").getInputStream().readAllBytes());
        return mvc.perform(multipart("/api/admin/tracks").file(file).header("Authorization", admin))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
    }

    private ResultActions patchJson(String url, String bearer, String json) throws Exception {
        return mvc.perform(patch(url).header("Authorization", bearer)
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    @Test
    void updateTrackMetadata() throws Exception {
        String trackId = JsonPath.read(uploadMp3(), "$.imported[0].id");

        patchJson("/api/admin/tracks/" + trackId, admin, """
                {"title": "Нова назва", "trackNumber": 7, "artists": ["Другий", "Тест Виконавець"],
                 "genres": ["Jazz", "Нео-соул"]}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Нова назва"))
                .andExpect(jsonPath("$.trackNumber").value(7))
                .andExpect(jsonPath("$.artists[0].name").value("Другий"))
                .andExpect(jsonPath("$.artists[1].name").value("Тест Виконавець"))
                .andExpect(jsonPath("$.genres.length()").value(2))
                .andExpect(jsonPath("$.genres[0]").value("Jazz"))
                .andExpect(jsonPath("$.genres[1]").value("Нео-соул"));

        mvc.perform(get("/api/tracks/" + trackId).header("Authorization", listener))
                .andExpect(jsonPath("$.title").value("Нова назва"))
                .andExpect(jsonPath("$.artists[0].name").value("Другий"));
    }

    @Test
    void omittedFieldsStayUnchanged() throws Exception {
        String trackId = JsonPath.read(uploadMp3(), "$.imported[0].id");

        patchJson("/api/admin/tracks/" + trackId, admin, "{\"title\": \"Лише назва\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.artists[0].name").value("Тест Виконавець"))
                .andExpect(jsonPath("$.genres[0]").value("Rock"))
                .andExpect(jsonPath("$.trackNumber").value(3));
    }

    @Test
    void blankValuesAre400() throws Exception {
        String trackId = JsonPath.read(uploadMp3(), "$.imported[0].id");

        patchJson("/api/admin/tracks/" + trackId, admin, "{\"title\": \"   \"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        patchJson("/api/admin/tracks/" + trackId, admin, "{\"artists\": []}")
                .andExpect(status().isBadRequest());
        patchJson("/api/admin/tracks/" + trackId, admin, "{\"artists\": [\" \"]}")
                .andExpect(status().isBadRequest());
    }

    @Test
    void updateAlbum() throws Exception {
        String albumId = JsonPath.read(uploadMp3(), "$.imported[0].album.id");

        patchJson("/api/admin/albums/" + albumId, admin, "{\"title\": \"Перейменований\", \"releaseYear\": 1999}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Перейменований"))
                .andExpect(jsonPath("$.releaseYear").value(1999))
                .andExpect(jsonPath("$.tracks.length()").value(1));
    }

    @Test
    void updateArtistAndNameTaken() throws Exception {
        String upload = uploadMp3();
        String artistId = JsonPath.read(upload, "$.imported[0].artists[0].id");
        String trackId = JsonPath.read(upload, "$.imported[0].id");
        patchJson("/api/admin/tracks/" + trackId, admin, "{\"artists\": [\"Тест Виконавець\", \"Зайнятий\"]}")
                .andExpect(status().isOk());

        patchJson("/api/admin/artists/" + artistId, admin, "{\"name\": \"Новий\", \"bio\": \"Біографія\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Новий"))
                .andExpect(jsonPath("$.bio").value("Біографія"));
        patchJson("/api/admin/artists/" + artistId, admin, "{\"name\": \"зайнятий\"}")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ARTIST_NAME_TAKEN"));
    }

    @Test
    void listenerCannotEdit() throws Exception {
        String trackId = JsonPath.read(uploadMp3(), "$.imported[0].id");

        patchJson("/api/admin/tracks/" + trackId, listener, "{\"title\": \"x\"}")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    void unknownIdsAre404() throws Exception {
        String id = UUID.randomUUID().toString();
        patchJson("/api/admin/tracks/" + id, admin, "{\"title\": \"x\"}").andExpect(status().isNotFound());
        patchJson("/api/admin/albums/" + id, admin, "{\"title\": \"x\"}").andExpect(status().isNotFound());
        patchJson("/api/admin/artists/" + id, admin, "{\"name\": \"x\"}").andExpect(status().isNotFound());
        mvc.perform(delete("/api/admin/tracks/" + id).header("Authorization", admin))
                .andExpect(status().isNotFound());
    }
}
