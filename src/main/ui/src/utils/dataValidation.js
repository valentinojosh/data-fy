const ARTIST_PANELS = ['artistsShort', 'artistsMedium', 'artistsLong'];
const TRACK_PANELS = ['tracksShort', 'tracksMedium', 'tracksLong', 'recommendations'];
const PANELS = [...ARTIST_PANELS, ...TRACK_PANELS, 'topSixGenres'];
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function items(value) {
    if (!Array.isArray(value)) {
        return null;
    }
    const valid = value.filter(item =>
        isRecord(item) && typeof item.id === 'string' && item.id.trim() &&
        typeof item.name === 'string' && item.name.trim()
    );
    return valid.length || !value.length ? valid : null;
}

function genres(value) {
    if (!isRecord(value)) {
        return null;
    }
    const entries = Object.entries(value);
    const valid = entries.filter(([genre, score]) => genre.trim() && Number.isFinite(score) && score > 0);
    return valid.length || !entries.length ? Object.fromEntries(valid) : null;
}

export function parseDashboard(raw) {
    if (!isRecord(raw) || !Object.hasOwn(raw, 'estimateStatus') ||
        !PANELS.some(key => Object.hasOwn(raw, key))) {
        throw new TypeError('Unexpected dashboard response');
    }

    const dashboard = Object.fromEntries([...ARTIST_PANELS, ...TRACK_PANELS].map(key => [key, items(raw[key])]));
    dashboard.topSixGenres = genres(raw.topSixGenres);
    const hasMinutes = raw.estimateStatus === 'AVAILABLE' && Number.isFinite(raw.minutes) && raw.minutes >= 0;
    dashboard.minutes = hasMinutes ? raw.minutes : null;
    dashboard.estimateStatus = hasMinutes ? 'AVAILABLE' :
        raw.estimateStatus === 'INSUFFICIENT' ? 'INSUFFICIENT' : 'UNAVAILABLE';
    return dashboard;
}
