package ua.kpi.resonance.equalizer;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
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

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class EqPresetControllerTest {

    private static final String GAINS = "[1,2,3,4,5,6,7,8,9,10]";

    @Autowired
    MockMvc mvc;

    private String bearer;

    @BeforeEach
    void login() throws Exception {
        bearer = register("eq-owner@test.com");
    }

    private String register(String email) throws Exception {
        String body = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("""
                        {"username": "Слухач", "email": "%s", "password": "correct-horse-battery"}""".formatted(email)))
                .andReturn().getResponse().getContentAsString();
        return "Bearer " + JsonPath.<String>read(body, "$.accessToken");
    }

    private String json(String name, int preamp, String gains) {
        return "{\"name\": \"%s\", \"preampDb\": %d, \"bandGains\": %s}".formatted(name, preamp, gains);
    }

    private ResultActions create(String token, String body) throws Exception {
        return mvc.perform(post("/api/eq-presets").header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private ResultActions update(String token, String id, String body) throws Exception {
        return mvc.perform(put("/api/eq-presets/" + id).header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private String idOf(String name) throws Exception {
        String list = mvc.perform(get("/api/eq-presets").header("Authorization", bearer))
                .andReturn().getResponse().getContentAsString();
        return JsonPath.<List<String>>read(list, "$[?(@.name == '" + name + "')].id").get(0);
    }

    @Test
    void listsBuiltInFirst() throws Exception {
        create(bearer, json("Мій", 0, GAINS)).andExpect(status().isCreated());

        ResultActions list = mvc.perform(get("/api/eq-presets").header("Authorization", bearer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(9))
                .andExpect(jsonPath("$[8].builtIn").value(false))
                .andExpect(jsonPath("$[8].name").value("Мій"));
        for (int i = 0; i < 8; i++) {
            list.andExpect(jsonPath("$[" + i + "].builtIn").value(true));
        }
    }

    @Test
    void createAndUpdateOwn() throws Exception {
        String created = create(bearer, json("Мій", -2, GAINS))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("Мій"))
                .andExpect(jsonPath("$.preampDb").value(-2.0))
                .andExpect(jsonPath("$.bandGains.length()").value(10))
                .andExpect(jsonPath("$.builtIn").value(false))
                .andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(created, "$.id");

        update(bearer, id, json("Новий", 3, "[0,0,0,0,0,0,0,0,0,-12]"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Новий"))
                .andExpect(jsonPath("$.preampDb").value(3.0))
                .andExpect(jsonPath("$.bandGains[9]").value(-12.0));

        mvc.perform(delete("/api/eq-presets/" + id).header("Authorization", bearer))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/eq-presets").header("Authorization", bearer))
                .andExpect(jsonPath("$.length()").value(8));
    }

    @Test
    void gainOutOfRange() throws Exception {
        create(bearer, json("Гучний", 0, "[13,0,0,0,0,0,0,0,0,0]"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
        create(bearer, json("Гучний", 13, GAINS))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    void nineBands() throws Exception {
        create(bearer, json("Мало", 0, "[0,0,0,0,0,0,0,0,0]"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    void builtInIsReadOnly() throws Exception {
        String flat = idOf("Flat");

        update(bearer, flat, json("Flat", 0, GAINS))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
        mvc.perform(delete("/api/eq-presets/" + flat).header("Authorization", bearer))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    void foreignIs404() throws Exception {
        String other = register("eq-other@test.com");
        String id = JsonPath.read(create(other, json("Чужий", 0, GAINS)).andReturn().getResponse()
                .getContentAsString(), "$.id");

        update(bearer, id, json("Мій", 0, GAINS)).andExpect(status().isNotFound());
        mvc.perform(delete("/api/eq-presets/" + id).header("Authorization", bearer))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    void duplicateName() throws Exception {
        create(bearer, json("Мій", 0, GAINS)).andExpect(status().isCreated());
        create(bearer, json("Мій", 1, GAINS))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PRESET_NAME_TAKEN"));

        create(bearer, json("Flat", 0, GAINS)).andExpect(status().isCreated());

        String second = JsonPath.read(create(bearer, json("Другий", 0, GAINS)).andReturn().getResponse()
                .getContentAsString(), "$.id");
        update(bearer, second, json("Мій", 0, GAINS))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PRESET_NAME_TAKEN"));
        update(bearer, second, json("Другий", 5, GAINS)).andExpect(status().isOk());
    }
}
