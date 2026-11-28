package ua.kpi.resonance.user;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.common.ResonanceProperties;

/** Creates the administrator account on startup if it does not exist yet (the password comes from .env.local). */
@Component
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final ResonanceProperties.Admin admin;

    public AdminBootstrap(UserRepository users, PasswordEncoder passwordEncoder, ResonanceProperties props) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.admin = props.admin();
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        String email = Emails.normalize(admin.email());
        if (users.existsByEmail(email)) {
            return;
        }
        if (admin.password() == null || admin.password().isBlank()) {
            log.warn("ADMIN_PASSWORD is not set, administrator account was not created");
            return;
        }
        users.save(new User("admin", email, passwordEncoder.encode(admin.password()), UserRole.ADMIN));
        log.info("Administrator account created: {}", email);
    }
}
