package ua.kpi.resonance.media.format;

import java.nio.file.Path;

public record OpusFile(Path path) implements AudioFileElement {

    @Override
    public AudioFormat format() {
        return AudioFormat.OPUS;
    }

    @Override
    public <R> R accept(AudioFileVisitor<R> visitor) {
        return visitor.visitOpus(this);
    }
}
