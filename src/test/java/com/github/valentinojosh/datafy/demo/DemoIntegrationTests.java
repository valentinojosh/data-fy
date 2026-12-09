package com.github.valentinojosh.datafy.demo;

import com.github.valentinojosh.datafy.config.SecretsManager;
import com.github.valentinojosh.datafy.config.SpotifyApiFactory;
import com.github.valentinojosh.datafy.controller.AuthController;
import com.github.valentinojosh.datafy.controller.DataController;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.closeTo;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "datafy.spotify-live-enabled=true")
@ActiveProfiles({"demo", "production"})
@AutoConfigureMockMvc
class DemoIntegrationTests {
    @Autowired private MockMvc mvc;
    @Autowired private ApplicationContext context;

    @Test
    void establishedScenarioProcessesRealDashboardPipeline() throws Exception {
        mvc.perform(get("/api/demo/established/data"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(header().exists("Content-Security-Policy"))
                .andExpect(jsonPath("$.artistsShort[0].name").value("Luma Wren"))
                .andExpect(jsonPath("$.artistsMedium[0].name").value("Sora Flint"))
                .andExpect(jsonPath("$.tracksShort[0].name").value("Signs of Spring"))
                .andExpect(jsonPath("$.tracksLong[0].name").value("A Window Left Open"))
                .andExpect(jsonPath("$.topSixGenres.Instrumental").value(72))
                .andExpect(jsonPath("$.topSixGenres.Ambient").value(48))
                .andExpect(jsonPath("$.topSixGenres.Jazz").value(36))
                .andExpect(jsonPath("$.estimateStatus").value("AVAILABLE"))
                .andExpect(jsonPath("$.minutes", closeTo(21247.2, 0.02)))
                .andExpect(jsonPath("$.recommendations", hasSize(5)))
                .andExpect(jsonPath("$.recommendations[0].album.images[0].url").exists())
                .andExpect(jsonPath("$.recentTrackTotal").doesNotExist());
    }

    @Test
    void sparseAndEmptyResponsesKeepTheirOwnState() throws Exception {
        mvc.perform(get("/api/demo/sparse/data"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.artistsShort", hasSize(1)))
                .andExpect(jsonPath("$.topSixGenres.Ambient").value(12))
                .andExpect(jsonPath("$.recommendations").isEmpty())
                .andExpect(jsonPath("$.minutes", closeTo(124.8, 0.001)));

        mvc.perform(get("/api/demo/empty/data"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.artistsShort").isEmpty())
                .andExpect(jsonPath("$.topSixGenres").isEmpty())
                .andExpect(jsonPath("$.minutes").doesNotExist())
                .andExpect(jsonPath("$.estimateStatus").value("INSUFFICIENT"));

        mvc.perform(get("/api/demo/sparse/data"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.artistsShort", hasSize(1)));
    }

    @Test
    void zeroAndMalformedDurationRemainDistinct() throws Exception {
        mvc.perform(get("/api/demo/zero/data"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.minutes").value(0))
                .andExpect(jsonPath("$.estimateStatus").value("AVAILABLE"));

        mvc.perform(get("/api/demo/malformed/data"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.minutes").doesNotExist())
                .andExpect(jsonPath("$.estimateStatus").value("UNAVAILABLE"))
                .andExpect(jsonPath("$.tracksShort", hasSize(5)));
    }

    @Test
    void failuresDoNotRemoveIndependentPanels() throws Exception {
        mvc.perform(get("/api/demo/partial/data"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.topSixGenres").doesNotExist())
                .andExpect(jsonPath("$.tracksMedium").doesNotExist())
                .andExpect(jsonPath("$.tracksShort", hasSize(5)))
                .andExpect(jsonPath("$.artistsMedium", hasSize(5)))
                .andExpect(jsonPath("$.estimateStatus").value("AVAILABLE"));
    }

    @Test
    void demoNeverUsesSpotifyBeansEvenWithProductionProfileAndFlag() throws Exception {
        assertTrue(context.getBeansOfType(SpotifyApiFactory.class).isEmpty());
        assertTrue(context.getBeansOfType(SecretsManager.class).isEmpty());
        assertTrue(context.getBeansOfType(AuthController.class).isEmpty());
        assertTrue(context.getBeansOfType(DataController.class).isEmpty());

        mvc.perform(get("/api/login")).andExpect(status().isNotFound());
        mvc.perform(post("/api/token")).andExpect(status().is4xxClientError());
        mvc.perform(get("/api/data")).andExpect(status().isNotFound());
        mvc.perform(get("/api/demo/invalid/data")).andExpect(status().isNotFound());
        mvc.perform(get("/api/demo/denied/data")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/demo/established/data").header("Authorization", "Bearer fictional-test-value"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void artworkIsOriginalAndLocal() throws Exception {
        mvc.perform(get("/demo-art/0.svg"))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("image/svg+xml"))
                .andExpect(content().string(containsString("<circle")));
        mvc.perform(get("/demo-art/99.svg")).andExpect(status().isNotFound());
    }

    @Test
    void fictionalRankingsPageWithoutRepeatingTheirCatalogEntries() {
        var source = new DemoListeningSource(DemoListeningSource.Scenario.ESTABLISHED);
        var first = source.topTracks("long_term", 0, 50);
        var second = source.topTracks("long_term", 50, 50);
        var last = source.topTracks("long_term", 100, 50);
        assertEquals(50, first.length);
        assertEquals(50, second.length);
        assertEquals(20, last.length);
        assertEquals(0, source.topTracks("long_term", 120, 50).length);
        assertEquals("demo-track-50", second[0].getId());
        assertEquals("demo-track-119", last[19].getId());
    }
}
