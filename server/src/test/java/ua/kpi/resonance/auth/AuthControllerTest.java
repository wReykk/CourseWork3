package ua.kpi.resonance.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.user.User;
import ua.kpi.resonance.user.UserRepository;
import ua.kpi.resonance.user.UserRole;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AuthControllerTest {

    private static final String PASSWORD = "correct-horse-battery";

    @Autowired
    MockMvc mvc;

    @Autowired
    UserRepository users;

    private ResultActions postJson(String path, String body) throws Exception {
        return mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private ResultActions register(String email, String password) throws Exception {
        return postJson("/api/auth/register", """
                {"username": "Андрій", "email": "%s", "password": "%s"}""".formatted(email, password));
    }

    private ResultActions login(String email, String password) throws Exception {
        return postJson("/api/auth/login", """
                {"email": "%s", "password": "%s"}""".formatted(email, password));
    }

    private ResultActions refresh(String refreshToken) throws Exception {
        return postJson("/api/auth/refresh", """
                {"refreshToken": "%s"}""".formatted(refreshToken));
    }

    private static String field(ResultActions result, String path) throws Exception {
        return JsonPath.read(result.andReturn().getResponse().getContentAsString(), path);
    }

    @Test
    void registerReturnsTokens() throws Exception {
        ResultActions result = register("listener@test.com", PASSWORD)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.user.role").value("LISTENER"))
                .andExpect(jsonPath("$.user.email").value("listener@test.com"))
                .andExpect(jsonPath("$.user.username").value("Андрій"));

        assertThat(field(result, "$.accessToken")).isNotBlank();
        assertThat(field(result, "$.refreshToken")).isNotBlank();
    }

    @Test
    void accessTokenOpensMe() throws Exception {
        String access = field(register("me@test.com", PASSWORD), "$.accessToken");

        mvc.perform(get("/api/me").header("Authorization", "Bearer " + access))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("me@test.com"))
                .andExpect(jsonPath("$.role").value("LISTENER"));
    }

    @Test
    void emailIsCaseInsensitive() throws Exception {
        register("A@Test.com", PASSWORD).andExpect(status().isCreated());

        register("a@test.com", PASSWORD)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EMAIL_TAKEN"));
        login("a@TEST.com", PASSWORD).andExpect(status().isOk());
    }

    @Test
    void shortPasswordRejected() throws Exception {
        register("short@test.com", "1234567")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    void loginWrongPassword() throws Exception {
        register("wrong@test.com", PASSWORD);

        String wrongPassword = login("wrong@test.com", "not-the-password")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"))
                .andReturn().getResponse().getContentAsString();
        String unknownEmail = login("nobody@test.com", PASSWORD)
                .andExpect(status().isUnauthorized())
                .andReturn().getResponse().getContentAsString();

        assertThat(unknownEmail).isEqualTo(wrongPassword);
    }

    @Test
    void blockedUserCannotLoginOrRefresh() throws Exception {
        String refreshToken = field(register("blocked@test.com", PASSWORD), "$.refreshToken");
        User user = users.findByEmail("blocked@test.com").orElseThrow();
        user.setBlocked(true);

        login("blocked@test.com", PASSWORD)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCOUNT_BLOCKED"));
        refresh(refreshToken)
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCOUNT_BLOCKED"));
    }

    @Test
    void refreshRotates() throws Exception {
        String oldRefresh = field(register("rotate@test.com", PASSWORD), "$.refreshToken");

        ResultActions rotated = refresh(oldRefresh).andExpect(status().isOk());
        String newRefresh = field(rotated, "$.refreshToken");
        assertThat(newRefresh).isNotEqualTo(oldRefresh);
        assertThat(field(rotated, "$.accessToken")).isNotBlank();

        refresh(oldRefresh)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_TOKEN"));
        refresh(newRefresh).andExpect(status().isOk());
    }

    @Test
    void logoutRevokes() throws Exception {
        String refreshToken = field(register("logout@test.com", PASSWORD), "$.refreshToken");

        postJson("/api/auth/logout", """
                {"refreshToken": "%s"}""".formatted(refreshToken))
                .andExpect(status().isNoContent());

        refresh(refreshToken).andExpect(status().isUnauthorized());
    }

    @Test
    void adminBootstrapped() throws Exception {
        User admin = users.findByEmail("admin@resonance.local").orElseThrow();
        assertThat(admin.getRole()).isEqualTo(UserRole.ADMIN);

        login("admin@resonance.local", "admin-test-password")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("ADMIN"));
    }
}
