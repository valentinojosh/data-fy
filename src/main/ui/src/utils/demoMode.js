export const DEMO_MODE = process.env.REACT_APP_DEMO === 'true';

export const DEMO_SCENARIOS = {
    established: 'Established',
    sparse: 'Sparse',
    empty: 'Empty',
    partial: 'Partial failure'
};

export function demoDataUrl(scenario) {
    const known = Object.hasOwn(DEMO_SCENARIOS, scenario) || ['zero', 'malformed', 'denied'].includes(scenario);
    return '/api/demo/' + (known ? scenario : 'unknown') + '/data';
}

export function clearLiveSession() {
    localStorage.removeItem('spotify_token');
    localStorage.removeItem('objectData');
}
