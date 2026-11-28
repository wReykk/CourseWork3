package ua.kpi.resonance.common.security;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import ua.kpi.resonance.user.UserRole;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SecurityConfigTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    JwtService jwt;

    private String token(UserRole role) {
        return jwt.createAccessToken(new CurrentUser(UUID.randomUUID(), role));
    }

    @Test
    void requestWithoutTokenIsUnauthorized() throws Exception {
        mvc.perform(get("/api/me/ping"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_TOKEN"));
    }

    @Test
    void listenerCannotAccessAdminApi() throws Exception {
        mvc.perform(get("/api/admin/users").header("Authorization", "Bearer " + token(UserRole.LISTENER)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    void bearerTokenAuthenticatesRequest() throws Exception {
        // No such endpoint yet: passing security means we reach MVC and get 404, not 401.
        mvc.perform(get("/api/me/ping").header("Authorization", "Bearer " + token(UserRole.LISTENER)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    void streamAcceptsTokenFromQueryParameter() throws Exception {
        mvc.perform(get("/api/stream/" + UUID.randomUUID()).param("token", token(UserRole.LISTENER)))
                .andExpect(status().isNotFound());
    }

    @Test
    void queryTokenIgnoredOutsideStreamAndCovers() throws Exception {
        mvc.perform(get("/api/me/ping").param("token", token(UserRole.LISTENER)))
                .andExpect(status().isUnauthorized());
    }
}
