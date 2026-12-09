package com.github.valentinojosh.datafy.demo;

import com.github.valentinojosh.datafy.object.SpotifyData;
import com.github.valentinojosh.datafy.service.ListeningDashboard;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.server.ResponseStatusException;

import java.util.Locale;

@Controller
@Profile("demo")
public class DemoController {
    private final ListeningDashboard dashboard;

    public DemoController(ListeningDashboard dashboard) {
        this.dashboard = dashboard;
    }

    @GetMapping({"/", "/dash", "/error", "/privacy", "/auth-callback"})
    public String application() {
        return "forward:/index.html";
    }

    @GetMapping("/api/demo/{scenario}/data")
    public ResponseEntity<SpotifyData> dashboard(
            @PathVariable String scenario,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        if (authorization != null) {
            return ResponseEntity.badRequest().build();
        }

        DemoListeningSource.Scenario sample;
        try {
            sample = DemoListeningSource.Scenario.valueOf(scenario.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        if (sample == DemoListeningSource.Scenario.DENIED) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).cacheControl(CacheControl.noStore()).build();
        }

        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(dashboard.load(new DemoListeningSource(sample)));
    }

    @GetMapping(value = "/demo-art/{index}.svg", produces = "image/svg+xml")
    public ResponseEntity<String> artwork(@PathVariable int index) {
        if (index < 0 || index >= DemoArtwork.COUNT) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok().body(DemoArtwork.render(index));
    }
}
