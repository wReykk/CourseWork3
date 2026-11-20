package ua.kpi.resonance.catalog;

import jakarta.persistence.EntityManager;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/** Native SQL that JPQL cannot express: trigram search and the liked-tracks lookup. */
@Component
class CatalogQueries {

    private static final String MATCH = """
            (%1$s ILIKE '%%' || :escaped || '%%' ESCAPE '\\' OR word_similarity(:q, %1$s) > 0.3)""";

    private final EntityManager em;

    CatalogQueries(EntityManager em) {
        this.em = em;
    }

    List<UUID> searchTrackIds(String q, int limit) {
        return search("tracks", "title", q, limit);
    }

    List<UUID> searchArtistIds(String q, int limit) {
        return search("artists", "name", q, limit);
    }

    List<UUID> searchAlbumIds(String q, int limit) {
        return search("albums", "title", q, limit);
    }

    /** Ids among {@code trackIds} that the user has liked: one query per page of tracks. */
    Set<UUID> likedAmong(UUID userId, Collection<UUID> trackIds) {
        if (trackIds.isEmpty()) {
            return Set.of();
        }
        List<?> rows = em.createNativeQuery(
                        "SELECT track_id FROM liked_tracks WHERE user_id = :user AND track_id IN (:ids)")
                .setParameter("user", userId)
                .setParameter("ids", trackIds)
                .getResultList();
        return rows.stream().map(UUID.class::cast).collect(Collectors.toSet());
    }

    private List<UUID> search(String table, String column, String q, int limit) {
        String sql = "SELECT id FROM " + table + " WHERE " + MATCH.formatted(column)
                + " ORDER BY word_similarity(:q, " + column + ") DESC, " + column + " LIMIT :limit";
        List<?> rows = em.createNativeQuery(sql)
                .setParameter("escaped", escapeLike(q))
                .setParameter("q", q)
                .setParameter("limit", limit)
                .getResultList();
        return rows.stream().map(UUID.class::cast).toList();
    }

    /** Makes %, _ and the escape character itself match literally inside LIKE. */
    static String escapeLike(String q) {
        return q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
