package ua.kpi.resonance.catalog;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import ua.kpi.resonance.media.format.AudioFormat;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class CatalogControllerTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    TestCatalogFactory factory;

    private String bearer;

    @BeforeEach
    void login() throws Exception {
        String body = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("""
                        {"username": "Слухач", "email": "catalog@test.com", "password": "correct-horse-battery"}"""))
                .andReturn().getResponse().getContentAsString();
        bearer = "Bearer " + JsonPath.<String>read(body, "$.accessToken");
    }

    private ResultActions getJson(String path) throws Exception {
        return mvc.perform(get(path).header("Authorization", bearer));
    }

    @Test
    void listTracksPaged() throws Exception {
        factory.track("One", "Artist A", "Album A", AudioFormat.MP3);
        factory.track("Two", "Artist A", "Album A", AudioFormat.FLAC);
        factory.track("Three", "Artist B", "Album B", AudioFormat.OPUS);

        getJson("/api/tracks?page=0&size=2")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.total").value(3))
                .andExpect(jsonPath("$.items[0].title").value("Three"))
                .andExpect(jsonPath("$.items[0].artists[0].name").value("Artist B"))
                .andExpect(jsonPath("$.items[0].files[0].format").value("OPUS"))
                .andExpect(jsonPath("$.items[0].liked").value(false));
    }

    @Test
    void filterByGenre() throws Exception {
        factory.trackInGenre("Rock song", "Band", "LP", AudioFormat.MP3, "Rock");
        factory.trackInGenre("Pop song", "Singer", "EP", AudioFormat.MP3, "Pop");
        String genres = getJson("/api/genres").andReturn().getResponse().getContentAsString();
        List<String> rockIds = JsonPath.read(genres, "$[?(@.name == 'Rock')].id");

        getJson("/api/tracks?genre=" + rockIds.get(0))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].title").value("Rock song"))
                .andExpect(jsonPath("$.items[0].genres[0]").value("Rock"));
    }

    @Test
    void genresListsOnlyThoseWithTracksBiggestFirst() throws Exception {
        factory.trackInGenre("Pop one", "Singer", "EP", AudioFormat.MP3, "Pop");
        factory.trackInGenre("Pop two", "Singer", "EP", AudioFormat.MP3, "Pop");
        factory.trackInGenre("Rock song", "Band", "LP", AudioFormat.MP3, "Rock");

        getJson("/api/genres")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].name").value("Pop"))
                .andExpect(jsonPath("$[0].trackCount").value(2))
                .andExpect(jsonPath("$[1].name").value("Rock"))
                .andExpect(jsonPath("$[1].trackCount").value(1));
    }

    @Test
    void searchFindsByPartialAndTypo() throws Exception {
        factory.track("Bohemian Rhapsody", "Queen", "A Night at the Opera", AudioFormat.FLAC);
        factory.track("Other Song", "Someone", "Else", AudioFormat.MP3);

        getJson("/api/search?q=rhaps")
                .andExpect(jsonPath("$.tracks.length()").value(1))
                .andExpect(jsonPath("$.tracks[0].title").value("Bohemian Rhapsody"));
        getJson("/api/search?q=bohemain")
                .andExpect(jsonPath("$.tracks[0].title").value("Bohemian Rhapsody"));
        getJson("/api/search?q=que")
                .andExpect(jsonPath("$.artists.length()").value(1))
                .andExpect(jsonPath("$.artists[0].name").value("Queen"));
    }

    @Test
    void searchCyrillic() throws Exception {
        factory.track("Червона рута", "Софія Ротару", "Хіти", AudioFormat.MP3);

        getJson("/api/search?q=" + "рута")
                .andExpect(jsonPath("$.tracks.length()").value(1))
                .andExpect(jsonPath("$.tracks[0].title").value("Червона рута"));
    }

    @Test
    void searchCyrillicIgnoresCase() throws Exception {
        factory.track("Червона рута", "Софія Ротару", "Хіти", AudioFormat.MP3);

        for (String q : List.of("ЧЕРВОНА", "чЕрВоНа", "червона")) {
            getJson("/api/search?q=" + q)
                    .andExpect(jsonPath("$.tracks.length()").value(1))
                    .andExpect(jsonPath("$.tracks[0].title").value("Червона рута"));
        }
        getJson("/api/search?q=РОТАРУ")
                .andExpect(jsonPath("$.artists[0].name").value("Софія Ротару"));
    }

    @Test
    void searchCyrillicTypo() throws Exception {
        factory.track("Червона рута", "Софія Ротару", "Хіти", AudioFormat.MP3);
        factory.track("Інша пісня", "Хтось", "Щось", AudioFormat.MP3);

        getJson("/api/search?q=чевона")
                .andExpect(jsonPath("$.tracks.length()").value(1))
                .andExpect(jsonPath("$.tracks[0].title").value("Червона рута"));
        getJson("/api/search?q=ротару")
                .andExpect(jsonPath("$.artists[0].name").value("Софія Ротару"));
    }

    @Test
    void searchShortQuery() throws Exception {
        factory.track("A song", "A band", "An album", AudioFormat.MP3);

        getJson("/api/search?q=a")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tracks.length()").value(0))
                .andExpect(jsonPath("$.artists.length()").value(0))
                .andExpect(jsonPath("$.albums.length()").value(0));
    }

    @Test
    void searchEscapesWildcards() throws Exception {
        factory.track("Some song", "Some band", "Some album", AudioFormat.MP3);

        getJson("/api/search?q=%25%25")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tracks.length()").value(0))
                .andExpect(jsonPath("$.artists.length()").value(0))
                .andExpect(jsonPath("$.albums.length()").value(0));
    }

    @Test
    void albumAndArtistDetails() throws Exception {
        Track track = factory.track("Song", "Band", "Record", AudioFormat.MP3);
        String albumId = JsonPath.read(
                getJson("/api/albums").andReturn().getResponse().getContentAsString(), "$.items[0].id");
        String artistId = JsonPath.read(
                getJson("/api/artists").andReturn().getResponse().getContentAsString(), "$.items[0].id");

        getJson("/api/albums/" + albumId)
                .andExpect(jsonPath("$.title").value("Record"))
                .andExpect(jsonPath("$.tracks[0].id").value(track.getId().toString()));
        getJson("/api/artists/" + artistId)
                .andExpect(jsonPath("$.name").value("Band"))
                .andExpect(jsonPath("$.albums[0].title").value("Record"))
                .andExpect(jsonPath("$.topTracks[0].title").value("Song"));
    }

    @Test
    void trackNotFound() throws Exception {
        getJson("/api/tracks/" + UUID.randomUUID())
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }
}
