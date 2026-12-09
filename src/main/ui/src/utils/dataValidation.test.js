import {parseDashboard} from './dataValidation';
import {estimatedHours} from './listeningAwareness';
import {demoDataUrl} from './demoMode';

const artist = {id: 'demo-art-0', name: 'Fictional artist'};
const valid = {
    artistsShort: [artist], topSixGenres: {Ambient: 12}, tracksShort: [], minutes: 60, estimateStatus: 'AVAILABLE'
};

test('retains populated panels, a valid empty panel and a valid estimate', () => {
    expect(parseDashboard(valid)).toMatchObject(valid);
});

test('keeps zero separate from missing or insufficient duration', () => {
    expect(parseDashboard({...valid, minutes: 0}).minutes).toBe(0);
    expect(parseDashboard({...valid, estimateStatus: 'INSUFFICIENT', minutes: null}))
        .toMatchObject({minutes: null, estimateStatus: 'INSUFFICIENT'});
});

test('keeps other sections available when a known panel is missing or null', () => {
    expect(parseDashboard({...valid, artistsShort: undefined, tracksShort: null})).toMatchObject({
        artistsShort: null, tracksShort: null, topSixGenres: valid.topSixGenres
    });
});

test('drops malformed rows and scores while keeping valid rows', () => {
    const raw = {...valid, artistsShort: [null, artist, {name: 'Missing ID'}],
        topSixGenres: {Ambient: 12, Invalid: Infinity, Negative: -1}};
    expect(parseDashboard(raw)).toMatchObject({artistsShort: [artist], topSixGenres: {Ambient: 12}});
});

test('marks a malformed nonempty list as unavailable', () => {
    expect(parseDashboard({...valid, artistsShort: [null]}).artistsShort).toBeNull();
    expect(parseDashboard({...valid, topSixGenres: {Invalid: NaN}}).topSixGenres).toBeNull();
});

test.each([null, [], 1, 'error', {}, {estimateStatus: 'AVAILABLE'}, {artistsShort: []}])(
    'rejects unexpected dashboard body %p', raw => expect(() => parseDashboard(raw)).toThrow(TypeError)
);

test.each([NaN, Infinity, -1, null, '60'])('rejects unsupported duration %p', minutes => {
    expect(parseDashboard({...valid, minutes})).toMatchObject({minutes: null, estimateStatus: 'UNAVAILABLE'});
    expect(estimatedHours(minutes)).toBeNull();
});

test('converts minutes without premature rounding', () => {
    expect(estimatedHours(0)).toBe(0);
    expect(estimatedHours(90)).toBe(1.5);
    expect(estimatedHours(125)).toBeCloseTo(2.083333);
});

test('demo URLs stay on the same origin for arbitrary path input', () => {
    expect(demoDataUrl('..')).toBe('/api/demo/unknown/data');
    expect(demoDataUrl('established')).toBe('/api/demo/established/data');
    expect(demoDataUrl('https://unrelated.invalid/path')).toBe('/api/demo/unknown/data');
});
