package ua.kpi.resonance.catalog.dto;

import java.util.UUID;
import ua.kpi.resonance.media.format.AudioFormat;

public record AudioFileDto(UUID id, AudioFormat format, String codec, Integer bitrateKbps, Integer sampleRateHz,
        long sizeBytes) {
}
