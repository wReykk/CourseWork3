package ua.kpi.resonance.playlist;

import jakarta.validation.Valid;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import ua.kpi.resonance.common.security.CurrentUser;
import ua.kpi.resonance.playlist.dto.CreatePlaylistRequest;
import ua.kpi.resonance.playlist.dto.ItemOperationsRequest;
import ua.kpi.resonance.playlist.dto.PlaylistImportResult;
import ua.kpi.resonance.playlist.dto.PlaylistDto;
import ua.kpi.resonance.playlist.dto.PlaylistSummaryDto;
import ua.kpi.resonance.playlist.dto.UpdatePlaylistRequest;
import ua.kpi.resonance.playlist.export.M3uExportService;
import ua.kpi.resonance.playlist.m3uimport.M3uImportService;

@RestController
public class PlaylistController {

    private static final MediaType M3U = new MediaType("audio", "x-mpegurl", StandardCharsets.UTF_8);

    private final PlaylistService playlists;
    private final M3uExportService exporter;
    private final M3uImportService importer;

    public PlaylistController(PlaylistService playlists, M3uExportService exporter, M3uImportService importer) {
        this.playlists = playlists;
        this.exporter = exporter;
        this.importer = importer;
    }

    @GetMapping("/api/playlists")
    public List<PlaylistSummaryDto> list(@AuthenticationPrincipal CurrentUser me) {
        return playlists.list(me.id());
    }

    @PostMapping("/api/playlists")
    @ResponseStatus(HttpStatus.CREATED)
    public PlaylistDto create(@Valid @RequestBody CreatePlaylistRequest req, @AuthenticationPrincipal CurrentUser me) {
        return playlists.create(me.id(), req);
    }

    @PostMapping(path = "/api/playlists/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public PlaylistImportResult importM3u(@RequestParam("file") MultipartFile file,
            @RequestParam(name = "title", required = false) String title,
            @AuthenticationPrincipal CurrentUser me) throws IOException {
        return importer.importPlaylist(me.id(), file.getBytes(), file.getOriginalFilename(), title);
    }

    @GetMapping("/api/playlists/{id}")
    public PlaylistDto get(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser me) {
        return playlists.get(me.id(), id);
    }

    @PatchMapping("/api/playlists/{id}")
    public PlaylistDto update(@PathVariable UUID id, @Valid @RequestBody UpdatePlaylistRequest req,
            @AuthenticationPrincipal CurrentUser me) {
        return playlists.update(me.id(), id, req);
    }

    @DeleteMapping("/api/playlists/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser me) {
        playlists.delete(me.id(), id);
    }

    @PatchMapping("/api/playlists/{id}/items")
    public PlaylistDto applyOperations(@PathVariable UUID id, @Valid @RequestBody ItemOperationsRequest req,
            @AuthenticationPrincipal CurrentUser me) {
        return playlists.applyOperations(me.id(), id, req);
    }

    @GetMapping("/api/playlists/{id}/export.m3u")
    public ResponseEntity<String> exportM3u(@PathVariable UUID id, @AuthenticationPrincipal CurrentUser me) {
        String baseUrl = ServletUriComponentsBuilder.fromCurrentContextPath().build().toUriString();
        M3uExportService.M3uFile file = exporter.export(me.id(), id, baseUrl);
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename(file.fileName(), StandardCharsets.UTF_8).build();
        return ResponseEntity.ok()
                .contentType(M3U)
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .body(file.body());
    }
}
