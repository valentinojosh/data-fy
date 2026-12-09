package com.github.valentinojosh.datafy.service;

import se.michaelthelin.spotify.SpotifyApi;
import se.michaelthelin.spotify.model_objects.specification.Artist;
import se.michaelthelin.spotify.model_objects.specification.PlayHistory;
import se.michaelthelin.spotify.model_objects.specification.Track;
import se.michaelthelin.spotify.model_objects.specification.TrackSimplified;

import java.util.List;

/** Retains the original Spotify requests behind the dashboard's read boundary. */
public record SpotifyListeningSource(SpotifyApi api) implements ListeningSource {
    @Override
    public Artist[] topArtists(String timeRange, int limit) throws Exception {
        return api.getUsersTopArtists().time_range(timeRange).limit(limit).build().execute().getItems();
    }

    @Override
    public Track[] topTracks(String timeRange, int offset, int limit) throws Exception {
        return api.getUsersTopTracks().time_range(timeRange).offset(offset).limit(limit).build().execute().getItems();
    }

    @Override
    public PlayHistory[] recentlyPlayed(int limit) throws Exception {
        return api.getCurrentUsersRecentlyPlayedTracks().limit(limit).build().execute().getItems();
    }

    @Override
    public Artist[] artists(List<String> ids) throws Exception {
        return api.getSeveralArtists(String.join(",", ids)).build().execute();
    }

    @Override
    public TrackSimplified[] recommendations(List<String> seeds, int limit) throws Exception {
        return api.getRecommendations().seed_tracks(String.join(",", seeds)).limit(limit)
                .build().execute().getTracks();
    }

    @Override
    public Track[] tracks(List<String> ids) throws Exception {
        return api.getSeveralTracks(String.join(",", ids)).build().execute();
    }
}
