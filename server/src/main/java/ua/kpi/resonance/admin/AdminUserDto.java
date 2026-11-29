package ua.kpi.resonance.admin;

import java.time.Instant;
import java.util.UUID;
import ua.kpi.resonance.user.User;
import ua.kpi.resonance.user.UserRole;

public record AdminUserDto(UUID id, String username, String email, UserRole role, boolean blocked,
        Instant createdAt) {

    static AdminUserDto from(User u) {
        return new AdminUserDto(u.getId(), u.getUsername(), u.getEmail(), u.getRole(), u.isBlocked(),
                u.getCreatedAt());
    }
}
