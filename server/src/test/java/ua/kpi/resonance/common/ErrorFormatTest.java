package ua.kpi.resonance.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import ua.kpi.resonance.common.security.CurrentUser;
import ua.kpi.resonance.common.security.JwtService;
import ua.kpi.resonance.user.UserRole;

/** Errors raised by Spring itself must use the same {@code {code, message}} body as our own errors. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(ErrorFormatTest.BoomController.class)
class ErrorFormatTest {

    @TestConfiguration
    @RestController
    static class BoomController {
        @GetMapping("/api/test/boom")
        String boom() {
            throw new IllegalStateException("unexpected");
        }
    }

    @Autowired
    MockMvc mvc;

    @Autowired
    JwtService jwt;

    @Autowired
    GlobalExceptionHandler handler;

    private String bearer() {
        return "Bearer " + jwt.createAccessToken(new CurrentUser(UUID.randomUUID(), UserRole.LISTENER));
    }

    @Test
    void malformedPathVariableIs400() throws Exception {
        mvc.perform(get("/api/tracks/not-a-uuid").header("Authorization", bearer()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    @Test
    void malformedQueryParameterIs400() throws Exception {
        mvc.perform(get("/api/tracks").param("page", "abc").header("Authorization", bearer()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    void wrongMethodIs405() throws Exception {
        mvc.perform(put("/api/tracks").header("Authorization", bearer()))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.code").value("METHOD_NOT_ALLOWED"));
    }

    @Test
    void wrongContentTypeIs415() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.TEXT_PLAIN).content("hello"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.code").value("UNSUPPORTED_MEDIA_TYPE"));
    }

    @Test
    void unexpectedExceptionIs500WithoutDetails() throws Exception {
        mvc.perform(get("/api/test/boom").header("Authorization", bearer()))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.code").value("INTERNAL_ERROR"))
                .andExpect(jsonPath("$.message").value("Внутрішня помилка сервера"));
    }

    @Test
    void tooLargeUploadIs413() {
        // The servlet container enforces the size limit, so MockMvc cannot trigger it; call the handler directly.
        ResponseEntity<ApiError> response = handler.handleException(new MaxUploadSizeExceededException(200));
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONTENT_TOO_LARGE);
        assertThat(response.getBody().code()).isEqualTo("PAYLOAD_TOO_LARGE");
    }
}
