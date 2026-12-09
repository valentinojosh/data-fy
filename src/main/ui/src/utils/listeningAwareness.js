export function estimatedHours(minutes) {
    return Number.isFinite(minutes) && minutes >= 0 ? minutes / 60 : null;
}
