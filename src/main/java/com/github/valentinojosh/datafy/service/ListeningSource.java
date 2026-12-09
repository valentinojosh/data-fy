package com.github.valentinojosh.datafy.service;

import se.michaelthelin.spotify.model_objects.specification.Artist;
import se.michaelthelin.spotify.model_objects.specification.PlayHistory;
import se.michaelthelin.spotify.model_objects.specification.Track;
import se.michaelthelin.spotify.model_objects.specification.TrackSimplified;

import java.util.List;

/** The upstream reads used to assemble a single dashboard response. */
public interface ListeningSource {
    Artist[] topArtists(String timeRange, int limit) throws Exception;
    Track[] topTracks(String timeRange, int offset, int limit) throws Exception;
    PlayHistory[] recentlyPlayed(int limit) throws Exception;
    Artist[] artists(List<String> ids) throws Exception;
    TrackSimplified[] recommendations(List<String> seedTrackIds, int limit) throws Exception;
    Track[] tracks(List<String> ids) throws Exception;
}
