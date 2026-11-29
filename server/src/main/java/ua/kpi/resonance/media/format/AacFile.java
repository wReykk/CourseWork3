package ua.kpi.resonance.media.format;

import java.nio.file.Path;

public record AacFile(Path path) implements AudioFileElement {

    @Override
    public AudioFormat format() {
        return AudioFormat.AAC;
    }

    @Override
    public <R> R accept(AudioFileVisitor<R> visitor) {
        return visitor.visitAac(this);
    }
}
