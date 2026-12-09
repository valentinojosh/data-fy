package com.github.valentinojosh.datafy.service;

import com.github.valentinojosh.datafy.object.SpotifyData;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import se.michaelthelin.spotify.exceptions.detailed.UnauthorizedException;
import se.michaelthelin.spotify.model_objects.specification.Artist;
import se.michaelthelin.spotify.model_objects.specification.ArtistSimplified;
import se.michaelthelin.spotify.model_objects.specification.Track;
import se.michaelthelin.spotify.model_objects.specification.TrackSimplified;

import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.function.Function;

@Service
public class ListeningDashboard {
    private static final Logger LOG = LoggerFactory.getLogger(ListeningDashboard.class);
    private static final String SHORT = "short_term";
    private static final String MEDIUM = "medium_term";
    private static final String LONG = "long_term";
    private static final int DISPLAY_LIMIT = 5;
    private static final int GENRE_LIMIT = 50;

    private final ListeningMinutesEstimator estimator;
    private final ExecutorService executor = Executors.newFixedThreadPool(2);

    public ListeningDashboard(ListeningMinutesEstimator estimator) {
        this.estimator = estimator;
    }

    @PreDestroy
    public void close() {
        executor.shutdownNow();
    }

    public SpotifyData load(ListeningSource source) {
        var result = new SpotifyData();
        Future<ListeningMinutesEstimator.Estimate> minutes = executor.submit(() -> estimate(source));
        try {
            result.setArtistsShort(section("short-term artists", () -> source.topArtists(SHORT, DISPLAY_LIMIT)));
            result.setArtistsMedium(section("medium-term artists", () -> source.topArtists(MEDIUM, DISPLAY_LIMIT)));
            result.setArtistsLong(section("long-term artists", () -> source.topArtists(LONG, DISPLAY_LIMIT)));
            result.setTopSixGenres(section("genre ranking", () -> topGenres(source)));
            result.setTracksShort(section("short-term tracks", () -> source.topTracks(SHORT, 0, DISPLAY_LIMIT)));
            result.setTracksMedium(section("medium-term tracks", () -> source.topTracks(MEDIUM, 0, DISPLAY_LIMIT)));
            result.setTracksLong(section("long-term tracks", () -> source.topTracks(LONG, 0, DISPLAY_LIMIT)));
            result.setRecommendations(section("recommendations", () -> recommendations(source, result.getTracksShort())));
            finishEstimate(result, minutes);
            return result;
        } finally {
            if (!minutes.isDone()) {
                minutes.cancel(true);
            }
        }
    }

    private ListeningMinutesEstimator.Estimate estimate(ListeningSource source) throws Exception {
        return estimator.estimateAnnual((offset, limit) -> {
            Track[] tracks = Objects.requireNonNull(source.topTracks(LONG, offset, limit));
            int[] durations = new int[tracks.length];
            for (int i = 0; i < tracks.length; i++) {
                Track track = Objects.requireNonNull(tracks[i]);
                Integer duration = track.getDurationMs();
                if (duration == null || duration < 0) {
                    throw new IllegalArgumentException("Missing or invalid catalog duration");
                }
                durations[i] = duration;
            }
            return durations;
        });
    }

    private void finishEstimate(SpotifyData result, Future<ListeningMinutesEstimator.Estimate> future) {
        try {
            var estimate = future.get(15, TimeUnit.SECONDS);
            if (estimate.tracksCounted() == 0) {
                result.setEstimateStatus(SpotifyData.EstimateStatus.INSUFFICIENT);
            } else {
                result.setMinutes(estimate.minutes());
                result.setEstimateStatus(SpotifyData.EstimateStatus.AVAILABLE);
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            LOG.warn("Listening estimate interrupted");
        } catch (ExecutionException e) {
            if (e.getCause() instanceof UnauthorizedException) {
                throw new AuthenticationRequired();
            }
            LOG.warn("Listening estimate unavailable ({})", e.getCause().getClass().getSimpleName());
        } catch (TimeoutException e) {
            LOG.warn("Listening estimate exceeded the remaining wait budget");
        }
    }

    private Map<String, Integer> topGenres(ListeningSource source) throws Exception {
        var recentArtistIds = new LinkedHashSet<String>();
        for (var play : Objects.requireNonNull(source.recentlyPlayed(GENRE_LIMIT))) {
            if (play == null || play.getTrack() == null || play.getTrack().getArtists() == null) {
                continue;
            }
            for (ArtistSimplified artist : play.getTrack().getArtists()) {
                if (recentArtistIds.size() == GENRE_LIMIT) {
                    break;
                }
                if (artist != null && artist.getId() != null && !artist.getId().isBlank()) {
                    recentArtistIds.add(artist.getId());
                }
            }
        }

        Map<String, Integer> scores = new HashMap<>();
        if (!recentArtistIds.isEmpty()) {
            addGenres(scores, source.artists(List.copyOf(recentArtistIds)), 4);
        }
        addGenres(scores, source.topArtists(LONG, GENRE_LIMIT), 8);

        Map<String, Integer> ranked = new LinkedHashMap<>();
        scores.entrySet().stream()
                .sorted(Map.Entry.<String, Integer>comparingByValue(Comparator.reverseOrder())
                        .thenComparing(Map.Entry.comparingByKey()))
                .limit(6)
                .forEach(entry -> ranked.put(entry.getKey(), entry.getValue()));
        return ranked;
    }

    private void addGenres(Map<String, Integer> scores, Artist[] artists, int weight) {
        for (Artist artist : Objects.requireNonNull(artists)) {
            if (artist == null || artist.getGenres() == null) {
                continue;
            }
            for (String genre : artist.getGenres()) {
                if (genre != null && !genre.isBlank()) {
                    scores.merge(genre, weight, Integer::sum);
                }
            }
        }
    }

    private Track[] recommendations(ListeningSource source, Track[] shortTracks) throws Exception {
        if (shortTracks == null) {
            return null;
        }
        List<String> seeds = ids(shortTracks, Track::getId);
        if (seeds.isEmpty()) {
            return new Track[0];
        }
        List<String> recommendations = ids(source.recommendations(seeds, DISPLAY_LIMIT), TrackSimplified::getId);
        return recommendations.isEmpty() ? new Track[0] : source.tracks(recommendations);
    }

    private <T> List<String> ids(T[] items, Function<T, String> id) {
        return Arrays.stream(Objects.requireNonNull(items))
                .filter(Objects::nonNull)
                .map(id)
                .filter(value -> value != null && !value.isBlank())
                .distinct()
                .limit(DISPLAY_LIMIT)
                .toList();
    }

    private <T> T section(String name, SectionRead<T> read) {
        try {
            T result = read.get();
            if (result == null) {
                LOG.debug("{} returned no result", name);
            }
            return result;
        } catch (UnauthorizedException e) {
            throw new AuthenticationRequired();
        } catch (Exception e) {
            LOG.warn("{} unavailable ({})", name, e.getClass().getSimpleName());
            return null;
        }
    }

    @FunctionalInterface
    private interface SectionRead<T> {
        T get() throws Exception;
    }

    public static class AuthenticationRequired extends RuntimeException {
    }
}
