package ua.kpi.resonance.media.format;

import java.nio.file.Path;

public record WavFile(Path path) implements AudioFileElement {

    @Override
    public AudioFormat format() {
        return AudioFormat.WAV;
    }

    @Override
    public <R> R accept(AudioFileVisitor<R> visitor) {
        return visitor.visitWav(this);
    }
}
