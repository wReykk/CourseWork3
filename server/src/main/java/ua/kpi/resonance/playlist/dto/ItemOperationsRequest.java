package ua.kpi.resonance.playlist.dto;

import jakarta.validation.constraints.Size;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;

/** {@code version} is the playlist version the client last saw; a mismatch means somebody else edited it. */
public record ItemOperationsRequest(long version, @NotNull @Size(max = 1000) List<@Valid @NotNull ItemOperation> operations) {
}
