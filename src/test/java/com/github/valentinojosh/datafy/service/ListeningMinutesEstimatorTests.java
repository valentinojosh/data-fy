package com.github.valentinojosh.datafy.service;

import org.junit.jupiter.api.Test;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Deque;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ListeningMinutesEstimatorTests {
    private final ListeningMinutesEstimator estimator = new ListeningMinutesEstimator();

    @Test
    void advancesOffsetAndStopsAfterPartialPage() throws Exception {
        Deque<int[]> pages = new ArrayDeque<>();
        pages.add(filledPage(50, 60_000));
        pages.add(filledPage(2, 60_000));
        List<Integer> offsets = new ArrayList<>();

        float result = estimator.estimateAnnualMinutes((offset, limit) -> {
            offsets.add(offset);
            assertEquals(50, limit);
            return pages.remove();
        });

        assertEquals(List.of(0, 50), offsets);
        assertEquals(52 * 52, result);
    }

    @Test
    void stopsAtMaximumTrackBoundaryWithoutExtraRequest() throws Exception {
        List<Integer> offsets = new ArrayList<>();

        float result = estimator.estimateAnnualMinutes((offset, limit) -> {
            offsets.add(offset);
            return filledPage(limit, 60_000);
        });

        assertEquals(List.of(0, 50, 100, 150, 200, 250, 300), offsets);
        assertEquals(350 * 52, result);
    }

    @Test
    void handlesEmptyAndInvalidDurations() throws Exception {
        assertEquals(0, estimator.estimateAnnualMinutes((offset, limit) -> new int[0]));
        assertEquals(52, estimator.estimateAnnualMinutes((offset, limit) -> new int[]{60_000, -1}));
    }

    @Test
    void propagatesExternalApiFailure() {
        assertThrows(IllegalStateException.class,
                () -> estimator.estimateAnnualMinutes((offset, limit) -> {
                    throw new IllegalStateException("Spotify unavailable");
                }));
    }

    @Test
    void sameRankedCatalogCannotDistinguishDifferentVolumesOfPlayback() throws Exception {
        float estimate = estimator.estimateAnnualMinutes((offset, limit) -> new int[]{180_000});
        double sparsePlaybackMinutes = 45_000 / 60_000.0;
        double repeatedPlaybackMinutes = 5_000 * 180_000 / 60_000.0;

        assertEquals(156, estimate);
        assertEquals(155.25, Math.abs(estimate - sparsePlaybackMinutes), 0.001);
        assertEquals(14_844, Math.abs(estimate - repeatedPlaybackMinutes), 0.001);
    }

    @Test
    void diverseFictionalPlaybackCanDifferFromCatalogAnnualization() throws Exception {
        float estimate = estimator.estimateAnnualMinutes((offset, limit) ->
                new int[]{150_000, 180_000, 210_000, 240_000});
        double observedMinutes = (100 * 140_000 + 60 * 150_000 + 40 * 200_000 + 20 * 90_000) / 60_000.0;

        assertEquals(676, estimate);
        assertEquals(546.6667, observedMinutes, 0.001);
        assertEquals(129.3333, Math.abs(estimate - observedMinutes), 0.001);
    }

    private int[] filledPage(int size, int durationMs) {
        int[] page = new int[size];
        Arrays.fill(page, durationMs);
        return page;
    }
}
