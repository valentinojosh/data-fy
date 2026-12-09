package com.github.valentinojosh.datafy.demo;

import com.github.valentinojosh.datafy.service.ListeningSource;
import se.michaelthelin.spotify.model_objects.specification.AlbumSimplified;
import se.michaelthelin.spotify.model_objects.specification.Artist;
import se.michaelthelin.spotify.model_objects.specification.ArtistSimplified;
import se.michaelthelin.spotify.model_objects.specification.Image;
import se.michaelthelin.spotify.model_objects.specification.PlayHistory;
import se.michaelthelin.spotify.model_objects.specification.Track;
import se.michaelthelin.spotify.model_objects.specification.TrackSimplified;

import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.function.IntFunction;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

/** Version 1 of the original fictional Lin Vale listening account. No provider data is used. */
final class DemoListeningSource implements ListeningSource {
    enum Scenario {
        ESTABLISHED, SPARSE, EMPTY, PARTIAL, ZERO, MALFORMED, DENIED
    }

    private record CatalogArtist(String name, String album, String... genres) {}

    private static final List<CatalogArtist> CATALOG_ARTISTS = List.of(
            new CatalogArtist("Luma Wren", "The Glass Orchard", "Ambient", "Instrumental"),
            new CatalogArtist("Fenn Aster", "Postcards to the Coast", "Acoustic", "Folk"),
            new CatalogArtist("The Meridian Loom", "Lines of Quiet", "Downtempo", "Instrumental"),
            new CatalogArtist("Sora Flint", "Notes in Cedar", "Jazz", "Acoustic"),
            new CatalogArtist("Hollis Fen", "The Inland Shore", "Folk", "Acoustic"),
            new CatalogArtist("Orla Venn", "Light in the Weave", "Instrumental", "Ambient"),
            new CatalogArtist("Calder Grove", "Field of Circles", "Jazz", "Downtempo"),
            new CatalogArtist("Mira Tern", "Lanterns Under Rain", "Ambient", "Downtempo"),
            new CatalogArtist("Near Atlas", "Map of Still Water", "Instrumental", "Acoustic"),
            new CatalogArtist("Bram Alder", "A Thread of Earth", "Folk", "Instrumental"),
            new CatalogArtist("Tess Arden", "Margins of the Day", "Jazz", "Instrumental"),
            new CatalogArtist("Elen Quarry", "Low Tide Letters", "Ambient", "Folk")
    );
    private static final List<String> TRACK_TITLES = List.of(
            "A Window Left Open", "Paper Ferry", "Signs of Spring", "Porch Light", "Beneath the Footbridge",
            "A Clear Meridian", "Kingfisher's Turn", "Thread of Rain", "Distant Weather", "Contours",
            "Evening on Alder Lane", "Stone and Stillness"
    );
    private static final List<String> TRACK_PREFIXES = List.of(
            "A Study in ", "Far from ", "Crossing ", "An Hour of ", "North of ",
            "The Shape of ", "At the Edge of ", "After ", "In the Company of ", "Remembering "
    );
    private static final List<String> TRACK_LOCATIONS = List.of(
            "Silver Reeds", "Cloud Gardens", "Cedar Steps", "Neap Water", "Rose Quay", "Long Fields",
            "Copper Marsh", "April Tide", "Clifftop Light", "Linden Row", "Soft Rain", "Winter Orchard"
    );
    private static final List<String> HELD_OUT_TITLES = List.of(
            "Harbor Without Bells", "Pale Lights in May", "Juniper Line",
            "The Night Cartographer", "Sea Glass", "A Place Among Pines"
    );
    private static final int RANKED_TRACKS = 120;
    private static final Instant REFERENCE = Instant.parse("2026-10-01T12:00:00Z");
    private static final List<Artist> ARTISTS = IntStream.range(0, CATALOG_ARTISTS.size())
            .mapToObj(DemoListeningSource::makeArtist).toList();
    private static final List<AlbumSimplified> ALBUMS = IntStream.range(0, CATALOG_ARTISTS.size())
            .mapToObj(DemoListeningSource::makeAlbum).toList();
    private static final List<Track> CATALOG = IntStream.range(0, RANKED_TRACKS + HELD_OUT_TITLES.size())
            .mapToObj(DemoListeningSource::makeTrack).toList();
    private static final Map<String, Track> TRACKS_BY_ID = CATALOG.stream()
            .collect(Collectors.toUnmodifiableMap(Track::getId, track -> track));
    private static final Map<String, Artist> ARTISTS_BY_ID = ARTISTS.stream()
            .collect(Collectors.toUnmodifiableMap(Artist::getId, artist -> artist));

    private final Scenario scenario;

    DemoListeningSource(Scenario scenario) {
        this.scenario = scenario;
    }

    @Override
    public Artist[] topArtists(String timeRange, int limit) {
        return page(ARTISTS, rangeStart(timeRange, 0, 3, 7),
                activityCount(ARTISTS.size()), 0, limit, Artist[]::new);
    }

    @Override
    public Track[] topTracks(String timeRange, int offset, int limit) {
        if (offset == 0 && scenario == Scenario.ZERO) {
            return new Track[]{CATALOG.get(0).builder().setDurationMs(0).build()};
        }
        if (offset == 0 && scenario == Scenario.MALFORMED && limit == 50) {
            return new Track[]{CATALOG.get(0).builder().setDurationMs(null).build()};
        }
        if (scenario == Scenario.PARTIAL && "medium_term".equals(timeRange)) {
            throw new IllegalStateException("Simulated unavailable range");
        }
        return page(CATALOG.subList(0, RANKED_TRACKS), rangeStart(timeRange, 2, 6, 0),
                activityCount(RANKED_TRACKS), offset, limit, Track[]::new);
    }

    @Override
    public PlayHistory[] recentlyPlayed(int limit) {
        if (scenario == Scenario.PARTIAL) {
            throw new IllegalStateException("Simulated unavailable recent plays");
        }
        int events = Math.min(limit, activityCount(28));
        return IntStream.range(0, events).mapToObj(i -> new PlayHistory.Builder()
                .setTrack(simplify(CATALOG.get((i * 5) % 12)))
                .setPlayedAt(Date.from(REFERENCE.minusSeconds(i * 410L * 60)))
                .build()).toArray(PlayHistory[]::new);
    }

    @Override
    public Artist[] artists(List<String> ids) {
        return ids.stream().map(ARTISTS_BY_ID::get).toArray(Artist[]::new);
    }

    @Override
    public TrackSimplified[] recommendations(List<String> seeds, int limit) {
        if (!seeds.stream().allMatch(TRACKS_BY_ID::containsKey)) {
            throw new IllegalArgumentException("Unknown fictional seed");
        }
        if (scenario == Scenario.SPARSE || scenario == Scenario.ZERO) {
            return new TrackSimplified[0];
        }
        int first = Math.floorMod(seeds.get(0).hashCode(), HELD_OUT_TITLES.size());
        return IntStream.range(0, Math.min(limit, HELD_OUT_TITLES.size()))
                .mapToObj(i -> simplify(CATALOG.get(RANKED_TRACKS + (first + i) % HELD_OUT_TITLES.size())))
                .toArray(TrackSimplified[]::new);
    }

    @Override
    public Track[] tracks(List<String> ids) {
        return ids.stream().map(TRACKS_BY_ID::get).toArray(Track[]::new);
    }

    private int activityCount(int fullCount) {
        return switch (scenario) {
            case EMPTY, DENIED -> 0;
            case SPARSE, ZERO -> 1;
            default -> fullCount;
        };
    }

    private int rangeStart(String range, int shortStart, int mediumStart, int longStart) {
        if (scenario == Scenario.SPARSE || scenario == Scenario.ZERO) {
            return 0;
        }
        return switch (range) {
            case "short_term" -> shortStart;
            case "medium_term" -> mediumStart;
            case "long_term" -> longStart;
            default -> throw new IllegalArgumentException("Unknown fictional range");
        };
    }

    private static <T> T[] page(List<T> items, int start, int available, int offset, int limit,
                                IntFunction<T[]> array) {
        return IntStream.range(Math.min(offset, available), Math.min(offset + limit, available))
                .mapToObj(i -> items.get((start + i) % items.size())).toArray(array);
    }

    private static Artist makeArtist(int index) {
        var artist = CATALOG_ARTISTS.get(index);
        return new Artist.Builder().setId("demo-artist-" + index).setName(artist.name())
                .setGenres(artist.genres()).setImages(image(index)).build();
    }

    private static AlbumSimplified makeAlbum(int index) {
        return new AlbumSimplified.Builder().setId("demo-album-" + index)
                .setName(CATALOG_ARTISTS.get(index).album()).setArtists(artistRef(index))
                .setImages(image(index + CATALOG_ARTISTS.size())).build();
    }

    private static Track makeTrack(int index) {
        int artist = index % CATALOG_ARTISTS.size();
        String title;
        if (index < TRACK_TITLES.size()) {
            title = TRACK_TITLES.get(index);
        } else if (index < RANKED_TRACKS) {
            title = TRACK_PREFIXES.get(index / CATALOG_ARTISTS.size() - 1) + TRACK_LOCATIONS.get(artist);
        } else {
            title = HELD_OUT_TITLES.get(index - RANKED_TRACKS);
        }
        return new Track.Builder().setId("demo-track-" + index).setName(title)
                .setTrackNumber(index / CATALOG_ARTISTS.size() + 1)
                .setAlbum(ALBUMS.get(artist)).setArtists(artistRef(artist))
                .setDurationMs(144_000 + (index * 17_000) % 123_000).build();
    }

    private static ArtistSimplified artistRef(int index) {
        var artist = ARTISTS.get(index);
        return new ArtistSimplified.Builder().setId(artist.getId()).setName(artist.getName()).build();
    }

    private static TrackSimplified simplify(Track track) {
        return new TrackSimplified.Builder().setId(track.getId()).setName(track.getName())
                .setArtists(track.getArtists()).setDurationMs(track.getDurationMs()).build();
    }

    private static Image image(int index) {
        return new Image.Builder().setUrl("/demo-art/" + index + ".svg").setWidth(160).setHeight(160).build();
    }
}
