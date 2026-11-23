package ua.kpi.resonance.library;

import java.io.Serializable;
import java.util.UUID;

/** Composite primary key of {@code liked_tracks}; component names must match the entity's @Id fields. */
public record LikedTrackId(UUID userId, UUID trackId) implements Serializable {
}
