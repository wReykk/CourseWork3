package ua.kpi.resonance.common;

import java.nio.file.Path;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Typed view of the {@code resonance.*} section of application.yml. */
@ConfigurationProperties("resonance")
public record ResonanceProperties(Path storageDir, Jwt jwt, Admin admin) {

    public record Jwt(String secret, Duration accessTtl, Duration refreshTtl) {
    }

    public record Admin(String email, String password) {
    }
}
