package ua.kpi.resonance.playlist.dto;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import jakarta.validation.Valid;
import java.util.UUID;

/** One step of a batch edit; the JSON field {@code type} selects the variant. */
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, include = JsonTypeInfo.As.PROPERTY, property = "type")
@JsonSubTypes({
    @JsonSubTypes.Type(value = ItemOperation.Add.class, name = "ADD"),
    @JsonSubTypes.Type(value = ItemOperation.Remove.class, name = "REMOVE"),
    @JsonSubTypes.Type(value = ItemOperation.Move.class, name = "MOVE")
})
public sealed interface ItemOperation {

    /**
     * Inserts a catalog track ({@code trackId}) or a file of the owner's computer ({@code local}) — exactly one
     * of them — at {@code position}, or at the end when it is null.
     */
    record Add(UUID trackId, @Valid LocalItemDto local, Integer position) implements ItemOperation {

        /** A catalog track. */
        public Add(UUID trackId, Integer position) {
            this(trackId, null, position);
        }
    }

    record Remove(UUID itemId) implements ItemOperation {
    }

    record Move(UUID itemId, int toPosition) implements ItemOperation {
    }
}
