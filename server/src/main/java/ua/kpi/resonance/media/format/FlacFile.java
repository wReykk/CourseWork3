package ua.kpi.resonance.media.format;

import java.nio.file.Path;

public record FlacFile(Path path) implements AudioFileElement {

    @Override
    public AudioFormat format() {
        return AudioFormat.FLAC;
    }

    @Override
    public <R> R accept(AudioFileVisitor<R> visitor) {
        return visitor.visitFlac(this);
    }
}
