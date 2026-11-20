package ua.kpi.resonance.user;

import java.util.Locale;

/** Emails are compared case-insensitively, so they are normalized once, before saving or searching. */
public final class Emails {

    private Emails() {
    }

    public static String normalize(String email) {
        return email == null ? null : email.trim().toLowerCase(Locale.ROOT);
    }
}
