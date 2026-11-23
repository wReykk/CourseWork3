package ua.kpi.resonance.equalizer;

import ua.kpi.resonance.common.ApiException;

/** Shared limits of the 10-band equalizer (presets and the saved player EQ follow the same rules). */
public final class EqBands {

    public static final int COUNT = 10;
    public static final float MIN_DB = -12f;
    public static final float MAX_DB = 12f;

    private EqBands() {
    }

    /** Throws 400 VALIDATION_ERROR unless the preamp and every band gain lie in [-12, 12] dB. */
    public static void check(float preampDb, float[] bandGains) {
        if (!inRange(preampDb)) {
            throw ApiException.badRequest("Підсилення preamp має бути від -12 до 12 дБ");
        }
        if (bandGains == null || bandGains.length != COUNT) {
            throw ApiException.badRequest("Еквалайзер має рівно 10 смуг");
        }
        for (float gain : bandGains) {
            if (!inRange(gain)) {
                throw ApiException.badRequest("Підсилення кожної смуги має бути від -12 до 12 дБ");
            }
        }
    }

    private static boolean inRange(float value) {
        return value >= MIN_DB && value <= MAX_DB;
    }
}
