export const GAUGE_REFERENCE_MINUTES = 25_000;

const COLOR_STOPS = [
    [0, [31, 140, 75]],
    [20, [55, 151, 77]],
    [50, [190, 146, 15]],
    [70, [223, 116, 40]],
    [80, [211, 68, 49]],
    [90, [179, 46, 53]],
    [100, [156, 35, 46]]
];

export function estimatedHours(minutes) {
    return Number.isFinite(minutes) && minutes >= 0 ? minutes / 60 : null;
}

export function listeningGauge(minutes) {
    if (estimatedHours(minutes) === null) {
        return null;
    }
    const percent = Math.min(minutes / GAUGE_REFERENCE_MINUTES, 1) * 100;
    const upperIndex = COLOR_STOPS.findIndex(([stop]) => percent <= stop && stop > 0);
    const [start, from] = COLOR_STOPS[upperIndex - 1];
    const [end, to] = COLOR_STOPS[upperIndex];
    const progress = (percent - start) / (end - start);
    const color = from.map((channel, index) => Math.round(channel + (to[index] - channel) * progress));
    return {percent, color: 'rgb(' + color.join(', ') + ')'};
}
