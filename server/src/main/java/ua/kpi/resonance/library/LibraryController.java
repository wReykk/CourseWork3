package ua.kpi.resonance.library;

import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import ua.kpi.resonance.catalog.dto.PageDto;
import ua.kpi.resonance.catalog.dto.TrackDto;
import ua.kpi.resonance.common.security.CurrentUser;
import ua.kpi.resonance.library.dto.HistoryEntryDto;
import ua.kpi.resonance.library.dto.RecordListenRequest;

@RestController
public class LibraryController {

    private final LibraryService library;

    public LibraryController(LibraryService library) {
        this.library = library;
    }

    @PutMapping("/api/me/likes/{trackId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void like(@PathVariable UUID trackId, @AuthenticationPrincipal CurrentUser me) {
        library.like(me.id(), trackId);
    }

    @DeleteMapping("/api/me/likes/{trackId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unlike(@PathVariable UUID trackId, @AuthenticationPrincipal CurrentUser me) {
        library.unlike(me.id(), trackId);
    }

    @GetMapping("/api/me/likes")
    public PageDto<TrackDto> likes(@RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size, @AuthenticationPrincipal CurrentUser me) {
        return library.likedTracks(me.id(), page, size);
    }

    @PostMapping("/api/me/history")
    @ResponseStatus(HttpStatus.CREATED)
    public void record(@Valid @RequestBody RecordListenRequest request, @AuthenticationPrincipal CurrentUser me) {
        library.recordListen(me.id(), request);
    }

    @GetMapping("/api/me/history")
    public List<HistoryEntryDto> history(@RequestParam(defaultValue = "50") int limit,
            @AuthenticationPrincipal CurrentUser me) {
        return library.history(me.id(), limit);
    }
}
