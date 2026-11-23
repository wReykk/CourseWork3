package ua.kpi.resonance.playlist;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import jakarta.persistence.EntityManager;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.catalog.TestCatalogFactory;
import ua.kpi.resonance.common.ApiException;
import ua.kpi.resonance.media.format.AudioFormat;
import ua.kpi.resonance.playlist.dto.CreatePlaylistRequest;
import ua.kpi.resonance.playlist.dto.ItemOperation;
import ua.kpi.resonance.playlist.dto.ItemOperationsRequest;
import ua.kpi.resonance.playlist.dto.PlaylistDto;
import ua.kpi.resonance.playlist.dto.PlaylistItemDto;
import ua.kpi.resonance.user.User;
import ua.kpi.resonance.user.UserRepository;
import ua.kpi.resonance.user.UserRole;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class PlaylistServiceTest {

    @Autowired
    PlaylistService service;

    @Autowired
    UserRepository users;

    @Autowired
    TestCatalogFactory factory;

    @Autowired
    EntityManager em;

    private UUID owner;
    private UUID a;
    private UUID b;
    private UUID c;
    private UUID d;
    private UUID playlist;

    @BeforeEach
    void setUp() {
        owner = users.save(new User("Власник", "owner@test.com", "x", UserRole.LISTENER)).getId();
        a = factory.track("A", "Band", "LP", AudioFormat.MP3).getId();
        b = factory.track("B", "Band", "LP", AudioFormat.MP3).getId();
        c = factory.track("C", "Band", "LP", AudioFormat.MP3).getId();
        d = factory.track("D", "Band", "LP", AudioFormat.MP3).getId();
        playlist = service.create(owner, new CreatePlaylistRequest("Мікс", null)).id();
    }

    private PlaylistDto apply(PlaylistDto current, ItemOperation... ops) {
        return service.applyOperations(owner, playlist, new ItemOperationsRequest(current.version(), List.of(ops)));
    }

    private static List<String> titles(PlaylistDto dto) {
        return dto.items().stream().map(i -> i.track().title()).toList();
    }

    @Test
    void addRemoveMoveKeepsPositionsContiguous() {
        PlaylistDto p = service.get(owner, playlist);
        long v0 = p.version();
        p = apply(p, new ItemOperation.Add(a, null), new ItemOperation.Add(b, null), new ItemOperation.Add(c, null),
                new ItemOperation.Add(d, null));
        assertThat(p.version()).isEqualTo(v0 + 1);
        assertThat(titles(p)).containsExactly("A", "B", "C", "D");

        UUID bItem = p.items().get(1).id();
        p = apply(p, new ItemOperation.Remove(bItem));
        assertThat(p.version()).isEqualTo(v0 + 2);

        UUID dItem = p.items().get(2).id();
        p = apply(p, new ItemOperation.Move(dItem, 0));
        assertThat(p.version()).isEqualTo(v0 + 3);

        em.flush();
        em.createNativeQuery("SET CONSTRAINTS ALL IMMEDIATE").executeUpdate();
        assertThat(titles(p)).containsExactly("D", "A", "C");
        assertThat(p.items()).extracting(PlaylistItemDto::position).containsExactly(0, 1, 2);
        assertThat(titles(service.get(owner, playlist))).containsExactly("D", "A", "C");
        assertThat(service.get(owner, playlist).items()).extracting(PlaylistItemDto::position)
                .containsExactly(0, 1, 2);
    }

    @Test
    void addAtPositionInsertsInPlace() {
        PlaylistDto p = apply(service.get(owner, playlist), new ItemOperation.Add(a, null),
                new ItemOperation.Add(b, null), new ItemOperation.Add(c, 1));

        assertThat(titles(p)).containsExactly("A", "C", "B");
        assertThat(p.items()).extracting(PlaylistItemDto::position).containsExactly(0, 1, 2);
    }

    @Test
    void staleVersionRejectedAndNothingChanged() {
        PlaylistDto p = apply(service.get(owner, playlist), new ItemOperation.Add(a, null));

        assertThatThrownBy(() -> service.applyOperations(owner, playlist,
                new ItemOperationsRequest(p.version() - 1, List.of(new ItemOperation.Add(b, null)))))
                .isInstanceOfSatisfying(ApiException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(e.getCode()).isEqualTo("VERSION_CONFLICT");
                });

        PlaylistDto after = service.get(owner, playlist);
        assertThat(titles(after)).containsExactly("A");
        assertThat(after.version()).isEqualTo(p.version());
    }

    @Test
    void invalidOperationRollsBackWholeBatch() {
        PlaylistDto p = service.get(owner, playlist);

        assertThatThrownBy(() -> apply(p, new ItemOperation.Add(a, null), new ItemOperation.Remove(UUID.randomUUID())))
                .isInstanceOfSatisfying(ApiException.class, e -> {
                    assertThat(e.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(e.getCode()).isEqualTo("VALIDATION_ERROR");
                });

        PlaylistDto after = service.get(owner, playlist);
        assertThat(after.items()).isEmpty();
        assertThat(after.version()).isEqualTo(p.version());
    }

    @Test
    void unknownTrackAndBadPositionsAreRejected() {
        PlaylistDto p = apply(service.get(owner, playlist), new ItemOperation.Add(a, null));
        UUID item = p.items().get(0).id();

        assertThatThrownBy(() -> apply(p, new ItemOperation.Add(UUID.randomUUID(), null)))
                .isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> apply(p, new ItemOperation.Add(b, 5))).isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> apply(p, new ItemOperation.Add(b, -1))).isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> apply(p, new ItemOperation.Move(item, 1))).isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> apply(p, new ItemOperation.Move(UUID.randomUUID(), 0)))
                .isInstanceOf(ApiException.class);
        assertThat(titles(service.get(owner, playlist))).containsExactly("A");
    }

    @Test
    void sameTrackTwice() {
        PlaylistDto p = apply(service.get(owner, playlist), new ItemOperation.Add(a, null),
                new ItemOperation.Add(a, null));

        assertThat(p.items()).hasSize(2);
        assertThat(p.items()).extracting(i -> i.track().id()).containsExactly(a, a);
        assertThat(p.items().get(0).id()).isNotEqualTo(p.items().get(1).id());
    }

    @Test
    void foreignPlaylistIsNotFound() {
        UUID stranger = users.save(new User("Чужий", "stranger@test.com", "x", UserRole.LISTENER)).getId();

        assertThatThrownBy(() -> service.get(stranger, playlist)).isInstanceOfSatisfying(ApiException.class,
                e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
        assertThatThrownBy(() -> service.applyOperations(stranger, playlist, new ItemOperationsRequest(0, List.of())))
                .isInstanceOfSatisfying(ApiException.class,
                        e -> assertThat(e.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }
}
