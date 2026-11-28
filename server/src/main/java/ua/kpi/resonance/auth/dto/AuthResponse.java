package ua.kpi.resonance.auth.dto;

import ua.kpi.resonance.user.UserDto;

public record AuthResponse(String accessToken, String refreshToken, UserDto user) {
}
