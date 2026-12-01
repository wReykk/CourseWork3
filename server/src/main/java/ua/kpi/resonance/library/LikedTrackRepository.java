package ua.kpi.resonance.library;

import java.time.Instant;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ua.kpi.resonance.catalog.Track;

public interface LikedTrackRepository extends JpaRepository<LikedTrack, LikedTrackId> {

    /** Insert-if-absent in one statement, so two concurrent PUTs cannot fail on the primary key. */
    @Modifying
    @Query(value = """
            INSERT INTO liked_tracks (user_id, track_id, liked_at) VALUES (:userId, :trackId, :at)
            ON CONFLICT (user_id, track_id) DO NOTHING""", nativeQuery = true)
    void like(@Param("userId") UUID userId, @Param("trackId") UUID trackId, @Param("at") Instant at);

    @Modifying
    @Query("DELETE FROM LikedTrack l WHERE l.userId = :userId AND l.trackId = :trackId")
    void unlike(@Param("userId") UUID userId, @Param("trackId") UUID trackId);

    @Query(value = "SELECT t FROM Track t LEFT JOIN FETCH t.album JOIN LikedTrack l ON l.trackId = t.id WHERE l.userId = :userId "
            + "ORDER BY l.likedAt DESC, t.id",
            countQuery = "SELECT COUNT(l) FROM LikedTrack l WHERE l.userId = :userId")
    Page<Track> findLikedTracks(@Param("userId") UUID userId, Pageable pageable);
}
