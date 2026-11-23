package ua.kpi.resonance.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.io.IOException;
import java.util.List;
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
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.user.UserRepository;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AdminControllerTest {

    private static final String LISTENER_EMAIL = "admin-test@test.com";

    @Autowired
    MockMvc mvc;

    @Autowired
    UserRepository users;

    private String admin;
    private String listener;

    @BeforeEach
    void login() throws Exception {
        String adminBody = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("""
                        {"email": "admin@resonance.local", "password": "admin-test-password"}"""))
                .andReturn().getResponse().getContentAsString();
        admin = "Bearer " + JsonPath.<String>read(adminBody, "$.accessToken");
        String body = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("""
                        {"username": "Слухач", "email": "admin-test@test.com", "password": "correct-horse-battery"}"""))
                .andReturn().getResponse().getContentAsString();
        listener = "Bearer " + JsonPath.<String>read(body, "$.accessToken");
    }

    private static MockMultipartFile audio(String name) throws IOException {
        return new MockMultipartFile("files", name, "application/octet-stream",
                new ClassPathResource("audio/" + name).getInputStream().readAllBytes());
    }

    private ResultActions upload(String bearer, String... names) throws Exception {
        MockMultipartHttpServletRequestBuilder request = multipart("/api/admin/tracks");
        for (String name : names) {
            request.file(audio(name));
        }
        return mvc.perform(request.header("Authorization", bearer));
    }

    private ResultActions block(String bearer, String userId) throws Exception {
        return mvc.perform(patch("/api/admin/users/" + userId).header("Authorization", bearer)
                .contentType(MediaType.APPLICATION_JSON).content("{\"blocked\": true}"));
    }

    @Test
    void listenerCannotUpload() throws Exception {
        upload(listener, "sine.mp3")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    void adminUploadsMultiple() throws Exception {
        upload(admin, "sine.mp3", "sine.flac", "garbage.mp3")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.imported.length()").value(2))
                .andExpect(jsonPath("$.skipped.length()").value(1))
                .andExpect(jsonPath("$.skipped[0]").value("garbage.mp3"));
    }

    @Test
    void blockUser() throws Exception {
        String list = mvc.perform(get("/api/admin/users").header("Authorization", admin))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String listenerId = JsonPath.<List<String>>read(list, "$[?(@.email == '" + LISTENER_EMAIL + "')].id").get(0);
        String adminId = JsonPath.<List<String>>read(list, "$[?(@.email == 'admin@resonance.local')].id").get(0);

        block(admin, listenerId)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.blocked").value(true));
        assertThat(users.findById(UUID.fromString(listenerId)).orElseThrow().isBlocked()).isTrue();

        block(admin, adminId).andExpect(status().isBadRequest());
    }

    @Test
    void formatStats() throws Exception {
        upload(admin, "sine.mp3", "sine.flac").andExpect(status().isCreated());

        mvc.perform(get("/api/admin/stats/formats").header("Authorization", admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.byFormat.MP3.count").value(1))
                .andExpect(jsonPath("$.byFormat.FLAC.count").value(1))
                .andExpect(jsonPath("$.losslessCount").value(1));
    }
}
