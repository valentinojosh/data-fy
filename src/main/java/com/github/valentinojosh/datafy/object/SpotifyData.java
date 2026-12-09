package com.github.valentinojosh.datafy.object;

import se.michaelthelin.spotify.model_objects.specification.*;

import java.util.Map;

public class SpotifyData {
    private Artist[] artistsShort;
    private Artist[] artistsMedium;
    private Artist[] artistsLong;
    private Map<String, Integer> topSixGenres;
    private Track[] tracksShort;
    private Track[] tracksMedium;
    private Track[] tracksLong;
    private Track[] recommendations;
    private Float minutes;
    private EstimateStatus estimateStatus = EstimateStatus.UNAVAILABLE;

    public SpotifyData(){
        // No-argument constructor
    }

    public Artist[] getArtistsShort() {
        return artistsShort;
    }

    public void setArtistsShort(Artist[] artistsShort) {
        this.artistsShort = artistsShort;
    }

    public Artist[] getArtistsMedium() {
        return artistsMedium;
    }

    public void setArtistsMedium(Artist[] artistsMedium) {
        this.artistsMedium = artistsMedium;
    }

    public Artist[] getArtistsLong() {
        return artistsLong;
    }

    public void setArtistsLong(Artist[] artistsLong) {
        this.artistsLong = artistsLong;
    }

    public Map<String, Integer> getTopSixGenres() {
        return topSixGenres;
    }

    public void setTopSixGenres(Map<String, Integer> topSixGenres) {
        this.topSixGenres = topSixGenres;
    }

    public Track[] getTracksShort() {
        return tracksShort;
    }

    public void setTracksShort(Track[] tracksShort) {
        this.tracksShort = tracksShort;
    }

    public Track[] getTracksMedium() {
        return tracksMedium;
    }

    public void setTracksMedium(Track[] tracksMedium) {
        this.tracksMedium = tracksMedium;
    }

    public Track[] getTracksLong() {
        return tracksLong;
    }

    public void setTracksLong(Track[] tracksLong) {
        this.tracksLong = tracksLong;
    }

    public Track[] getRecommendations() {
        return recommendations;
    }

    public void setRecommendations(Track[] recommendations) {
        this.recommendations = recommendations;
    }

    public Float getMinutes() {
        return minutes;
    }

    public void setMinutes(float minutes) {
        this.minutes = minutes;
    }

    public EstimateStatus getEstimateStatus() {
        return estimateStatus;
    }

    public void setEstimateStatus(EstimateStatus estimateStatus) {
        this.estimateStatus = estimateStatus;
    }

    public enum EstimateStatus {
        AVAILABLE, INSUFFICIENT, UNAVAILABLE
    }
}
