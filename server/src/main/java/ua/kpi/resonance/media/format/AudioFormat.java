package ua.kpi.resonance.media.format;

public enum AudioFormat {
    MP3("audio/mpeg", "mp3"),
    FLAC("audio/flac", "flac"),
    WAV("audio/wav", "wav"),
    OGG("audio/ogg", "ogg"),
    OPUS("audio/ogg", "opus"),
    AAC("audio/mp4", "m4a");

    private final String mimeType;
    private final String extension;

    AudioFormat(String mimeType, String extension) {
        this.mimeType = mimeType;
        this.extension = extension;
    }

    public String mimeType() {
        return mimeType;
    }

    public String extension() {
        return extension;
    }
}
