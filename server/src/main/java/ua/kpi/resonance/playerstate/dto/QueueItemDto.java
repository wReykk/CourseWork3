package ua.kpi.resonance.playerstate.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.UUID;

/**
 * One queue entry: a catalog track ({@code trackId}) or a file on the user's computer ({@code localPath}).
 * Local files are never uploaded; they exist only in the queue.
 */
public record QueueItemDto(
        @NotNull @Pattern(regexp = "CATALOG|LOCAL") String kind,
        UUID trackId,
        @Size(max = 1024) String localPath,
        @Size(max = 300) String title) {

    public static final String CATALOG = "CATALOG";
    public static final String LOCAL = "LOCAL";
}
