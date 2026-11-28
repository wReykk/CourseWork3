package ua.kpi.resonance.common.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.file.Path;
import java.time.Duration;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import ua.kpi.resonance.common.ApiException;
import ua.kpi.resonance.common.ResonanceProperties;
import ua.kpi.resonance.user.UserRole;

class JwtServiceTest {

    private static final String SECRET = "test-secret-test-secret-test-secret-0123456789";
    private static final String BASE64URL =
            "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

    private static JwtService service(Duration accessTtl) {
        return new JwtService(new ResonanceProperties(
                Path.of("target/test-storage"),
                new ResonanceProperties.Jwt(SECRET, accessTtl, Duration.ofDays(7)),
                new ResonanceProperties.Admin("admin@resonance.local", "pw")));
    }

    @Test
    void roundTrip() {
        JwtService jwt = service(Duration.ofMinutes(15));
        CurrentUser user = new CurrentUser(UUID.randomUUID(), UserRole.ADMIN);

        assertThat(jwt.parseAccessToken(jwt.createAccessToken(user))).isEqualTo(user);
    }

    @Test
    void expiredTokenRejected() {
        JwtService jwt = service(Duration.ofSeconds(-1));
        String token = jwt.createAccessToken(new CurrentUser(UUID.randomUUID(), UserRole.LISTENER));

        assertInvalidToken(() -> jwt.parseAccessToken(token));
    }

    @Test
    void tamperedTokenRejected() {
        JwtService jwt = service(Duration.ofMinutes(15));
        String token = jwt.createAccessToken(new CurrentUser(UUID.randomUUID(), UserRole.LISTENER));

        // Shift the last base64url char by 16 so its significant (high) bits change,
        // otherwise the decoded signature bytes could stay the same.
        char last = token.charAt(token.length() - 1);
        char replaced = BASE64URL.charAt((BASE64URL.indexOf(last) + 16) % 64);
        String tampered = token.substring(0, token.length() - 1) + replaced;

        assertInvalidToken(() -> jwt.parseAccessToken(tampered));
    }

    private static void assertInvalidToken(org.assertj.core.api.ThrowableAssert.ThrowingCallable call) {
        assertThatThrownBy(call)
                .isInstanceOfSatisfying(ApiException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED);
                    assertThat(e.getCode()).isEqualTo("INVALID_TOKEN");
                });
    }
}
