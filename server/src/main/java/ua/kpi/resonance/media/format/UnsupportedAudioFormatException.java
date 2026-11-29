package ua.kpi.resonance.media.format;

public class UnsupportedAudioFormatException extends RuntimeException {

    public UnsupportedAudioFormatException(String message) {
        super(message);
    }

    public UnsupportedAudioFormatException(String message, Throwable cause) {
        super(message, cause);
    }
}
