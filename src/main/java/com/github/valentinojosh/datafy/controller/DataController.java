package com.github.valentinojosh.datafy.controller;

import com.github.valentinojosh.datafy.config.SpotifyApiFactory;
import com.github.valentinojosh.datafy.object.SpotifyData;
import com.github.valentinojosh.datafy.service.ListeningDashboard;
import com.github.valentinojosh.datafy.service.SpotifyListeningSource;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Optional;

@RestController
@Profile("!demo")
@ConditionalOnProperty(name = "datafy.spotify-live-enabled", havingValue = "true")
@RequestMapping("/api")
@CrossOrigin(origins = "${cors.origin}")
public class DataController {
    private final SpotifyApiFactory spotifyApiFactory;
    private final ListeningDashboard dashboard;

    public DataController(SpotifyApiFactory spotifyApiFactory, ListeningDashboard dashboard) {
        this.spotifyApiFactory = spotifyApiFactory;
        this.dashboard = dashboard;
    }

    @GetMapping("/data")
    public ResponseEntity<SpotifyData> handleData(@RequestHeader(value = "Authorization", required = false) String header) {
        var token = extractBearerToken(header);
        if (token.isEmpty()) {
            return ResponseEntity.status(401).build();
        }
        var api = spotifyApiFactory.create();
        api.setAccessToken(token.get());
        try {
            return ResponseEntity.ok(dashboard.load(new SpotifyListeningSource(api)));
        } catch (ListeningDashboard.AuthenticationRequired e) {
            return ResponseEntity.status(401).build();
        }
    }

    static Optional<String> extractBearerToken(String authorizationHeader) {
        if (authorizationHeader == null || !authorizationHeader.startsWith("Bearer ")) {
            return Optional.empty();
        }
        String token = authorizationHeader.substring(7).trim();
        if (token.length() >= 2 && token.startsWith("\"") && token.endsWith("\"")) {
            token = token.substring(1, token.length() - 1);
        }
        return token.isBlank() ? Optional.empty() : Optional.of(token);
    }
}
