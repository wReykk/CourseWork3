package ua.kpi.resonance.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.auth.dto.AuthResponse;
import ua.kpi.resonance.auth.dto.LoginRequest;
import ua.kpi.resonance.auth.dto.RegisterRequest;
import ua.kpi.resonance.common.ApiException;
import ua.kpi.resonance.common.ResonanceProperties;
import ua.kpi.resonance.common.security.CurrentUser;
import ua.kpi.resonance.common.security.JwtService;
import ua.kpi.resonance.user.Emails;
import ua.kpi.resonance.user.User;
import ua.kpi.resonance.user.UserDto;
import ua.kpi.resonance.user.UserRepository;
import ua.kpi.resonance.user.UserRole;

@Service
public class AuthService {

    private static final int REFRESH_TOKEN_BYTES = 32;

    private final UserRepository users;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final Duration refreshTtl;
    private final SecureRandom random = new SecureRandom();

    public AuthService(UserRepository users, RefreshTokenRepository refreshTokens,
                       PasswordEncoder passwordEncoder, JwtService jwtService, ResonanceProperties props) {
        this.users = users;
        this.refreshTokens = refreshTokens;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.refreshTtl = props.jwt().refreshTtl();
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = Emails.normalize(request.email());
        if (users.existsByEmail(email)) {
            throw ApiException.conflict("EMAIL_TAKEN", "Користувач з таким email уже існує");
        }
        User user = users.save(new User(
                request.username().trim(), email, passwordEncoder.encode(request.password()), UserRole.LISTENER));
        return issueTokens(user);
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        User user = users.findByEmail(Emails.normalize(request.email()))
                .filter(u -> request.password() != null
                        && passwordEncoder.matches(request.password(), u.getPasswordHash()))
                .orElseThrow(AuthService::invalidCredentials);
        ensureNotBlocked(user);
        return issueTokens(user);
    }

    /** Rotation: the presented token is revoked and a new pair is issued. */
    @Transactional
    public AuthResponse refresh(String refreshToken) {
        RefreshToken stored = refreshTokens.findByTokenHash(sha256(refreshToken))
                .filter(t -> t.isUsable(Instant.now()))
                .orElseThrow(ApiException::invalidToken);
        ensureNotBlocked(stored.getUser());
        stored.revoke();
        return issueTokens(stored.getUser());
    }

    /** Idempotent: an unknown or already revoked token is not an error. */
    @Transactional
    public void logout(String refreshToken) {
        refreshTokens.findByTokenHash(sha256(refreshToken)).ifPresent(RefreshToken::revoke);
    }

    @Transactional(readOnly = true)
    public UserDto me(CurrentUser me) {
        return users.findById(me.id()).map(UserDto::from).orElseThrow(() -> ApiException.notFound("Користувача"));
    }

    private AuthResponse issueTokens(User user) {
        String refreshToken = newRefreshToken();
        refreshTokens.save(new RefreshToken(user, sha256(refreshToken), Instant.now().plus(refreshTtl)));
        String accessToken = jwtService.createAccessToken(new CurrentUser(user.getId(), user.getRole()));
        return new AuthResponse(accessToken, refreshToken, UserDto.from(user));
    }

    private String newRefreshToken() {
        byte[] bytes = new byte[REFRESH_TOKEN_BYTES];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static String sha256(String value) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is always available in the JDK", e);
        }
    }

    private static void ensureNotBlocked(User user) {
        if (user.isBlocked()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_BLOCKED", "Обліковий запис заблоковано");
        }
    }

    private static ApiException invalidCredentials() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Невірний email або пароль");
    }
}
