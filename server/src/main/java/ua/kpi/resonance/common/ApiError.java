package ua.kpi.resonance.common;

/** JSON body of every API error: {@code {"code": "...", "message": "..."}}. */
public record ApiError(String code, String message) {
}
