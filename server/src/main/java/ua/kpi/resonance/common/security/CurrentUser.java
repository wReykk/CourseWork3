package ua.kpi.resonance.common.security;

import java.util.UUID;
import ua.kpi.resonance.user.UserRole;

/** The authenticated user; controllers receive it via {@code @AuthenticationPrincipal CurrentUser me}. */
public record CurrentUser(UUID id, UserRole role) {
}
