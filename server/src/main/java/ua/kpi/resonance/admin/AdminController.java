package ua.kpi.resonance.admin;

import ua.kpi.resonance.admin.dto.AlbumUpdateRequest;
import ua.kpi.resonance.admin.dto.ArtistUpdateRequest;
import ua.kpi.resonance.admin.dto.TrackUpdateRequest;
import ua.kpi.resonance.catalog.dto.AlbumDto;
import ua.kpi.resonance.catalog.dto.ArtistDto;
import org.springframework.web.bind.annotation.DeleteMapping;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import ua.kpi.resonance.catalog.dto.TrackDto;
import ua.kpi.resonance.common.ApiException;
import ua.kpi.resonance.common.security.CurrentUser;
import ua.kpi.resonance.media.ImportResult;
import ua.kpi.resonance.media.TrackImportService;
import ua.kpi.resonance.media.analysis.FormatStatistics;

/** Administrator-only endpoints; the role check lives in SecurityConfig ({@code /api/admin/**}). */
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    public record BlockRequest(@NotNull Boolean blocked) {
    }

    private final TrackImportService importer;
    private final UserAdminService userAdmin;
    private final FormatStatsService stats;
    private final CatalogAdminService catalogAdmin;

    public AdminController(TrackImportService importer, UserAdminService userAdmin, FormatStatsService stats,
            CatalogAdminService catalogAdmin) {
        this.importer = importer;
        this.userAdmin = userAdmin;
        this.stats = stats;
        this.catalogAdmin = catalogAdmin;
    }

    @PostMapping(value = "/tracks", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ImportResult upload(@RequestParam("files") List<MultipartFile> files) {
        if (files.isEmpty()) {
            throw ApiException.badRequest("Не передано жодного файлу");
        }
        List<TrackDto> imported = new ArrayList<>();
        List<String> skipped = new ArrayList<>();
        for (MultipartFile file : files) {
            String name = file.getOriginalFilename() == null ? "unnamed" : file.getOriginalFilename();
            try (InputStream in = file.getInputStream()) {
                imported.add(importer.importFile(in, name));
            } catch (IOException e) {
                throw ApiException.storageError();
            } catch (ApiException e) {
                if (!"UNSUPPORTED_FORMAT".equals(e.getCode())) {
                    throw e;
                }
                skipped.add(name);
            }
        }
        return new ImportResult(imported, skipped);
    }

    @PatchMapping("/tracks/{id}")
    public TrackDto updateTrack(@AuthenticationPrincipal CurrentUser me, @PathVariable UUID id,
            @Valid @RequestBody TrackUpdateRequest request) {
        return catalogAdmin.updateTrack(me.id(), id, request);
    }

    @DeleteMapping("/tracks/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTrack(@PathVariable UUID id) {
        catalogAdmin.deleteTrack(id);
    }

    @PatchMapping("/albums/{id}")
    public AlbumDto updateAlbum(@AuthenticationPrincipal CurrentUser me, @PathVariable UUID id,
            @Valid @RequestBody AlbumUpdateRequest request) {
        return catalogAdmin.updateAlbum(me.id(), id, request);
    }

    @PatchMapping("/artists/{id}")
    public ArtistDto updateArtist(@AuthenticationPrincipal CurrentUser me, @PathVariable UUID id,
            @Valid @RequestBody ArtistUpdateRequest request) {
        return catalogAdmin.updateArtist(me.id(), id, request);
    }

    @GetMapping("/users")
    public List<AdminUserDto> users() {
        return userAdmin.list();
    }

    @PatchMapping("/users/{id}")
    public AdminUserDto block(@AuthenticationPrincipal CurrentUser me, @PathVariable UUID id,
            @Valid @RequestBody BlockRequest request) {
        return userAdmin.setBlocked(me.id(), id, request.blocked());
    }

    @GetMapping("/stats/formats")
    public FormatStatistics formatStats() {
        return stats.formats();
    }
}
