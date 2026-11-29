package ua.kpi.resonance.playlist.dto;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import java.util.UUID;

/** One step of a batch edit; the JSON field {@code type} selects the variant. */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, include = JsonTypeInfo.As.PROPERTY, property = "type")
@JsonSubTypes({
    @JsonSubTypes.Type(value = ItemOperation.Add.class, name = "ADD"),
    @JsonSubTypes.Type(value = ItemOperation.Remove.class, name = "REMOVE"),
    @JsonSubTypes.Type(value = ItemOperation.Move.class, name = "MOVE")
})
public sealed interface ItemOperation {

    /** Inserts a track at {@code position}, or at the end when it is null. */
    record Add(UUID trackId, Integer position) implements ItemOperation {
    }

    record Remove(UUID itemId) implements ItemOperation {
    }

    record Move(UUID itemId, int toPosition) implements ItemOperation {
    }
}
