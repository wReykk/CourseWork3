package ua.kpi.resonance.playlist;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PlaylistItemRepository extends JpaRepository<PlaylistItem, UUID> {

    @Query("select i from PlaylistItem i left join fetch i.track t left join fetch t.album "
            + "where i.playlistId = :playlistId order by i.position")
    List<PlaylistItem> findOrdered(@Param("playlistId") UUID playlistId);

    /** Rows of {playlistId, count}; playlists without items are absent. */
    @Query("select i.playlistId, count(i) from PlaylistItem i where i.playlistId in :ids group by i.playlistId")
    List<Object[]> countByPlaylist(@Param("ids") Collection<UUID> ids);

    @Query("select distinct i.playlistId from PlaylistItem i where i.track.id = :trackId")
    List<UUID> findPlaylistIdsContaining(@Param("trackId") UUID trackId);
}
