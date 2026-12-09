import React, {useEffect, useState} from "react";
import {useNavigate, useSearchParams} from "react-router-dom";
import axios from "axios";
import ArtistTable from "./ArtistTable";
import Genres from "./Genres";
import TrackTable from "./TrackTable";
import Wrapped from "./Wrapped";
import {clearLiveSession, DEMO_MODE, DEMO_SCENARIOS, demoDataUrl} from "../utils/demoMode";
import {parseDashboard} from "../utils/dataValidation";

const VIEWS = {genres: 'Top Genres', artists: 'Top Artists', tracks: 'Top Tracks', summary: 'Listening Summary'};
const PERIODS = {Short: '4 weeks', Medium: '6 months', Long: '1 year'};

function Options({label, values, selected, onSelect}) {
    return (
        <div className="query-selection dashboard-options">
            <div className="query-selection-header">{label}</div>
            <div className="query-selection-options" role="group" aria-label={label}>
                {Object.entries(values).map(([id, name]) => (
                    <button key={id} type="button" aria-pressed={selected === id} onClick={() => onSelect(id)}>
                        {name}
                    </button>
                ))}
            </div>
        </div>
    );
}

function DashboardData({scenario, onScenario}) {
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [view, setView] = useState('genres');
    const [artistPeriod, setArtistPeriod] = useState('Short');
    const [trackPeriod, setTrackPeriod] = useState('Short');

    useEffect(() => {
        const controller = new AbortController();
        const options = {signal: controller.signal, timeout: 8000};
        const api = process.env.REACT_APP_URL;
        if (!DEMO_MODE) {
            const token = localStorage.getItem('spotify_token');
            if (!token) {
                navigate('/error?reason=auth', {replace: true});
                return () => controller.abort();
            }
            options.headers = {Authorization: 'Bearer ' + token};
        }

        axios.get(DEMO_MODE ? demoDataUrl(scenario) : api + '/api/data', options)
            .then(response => {
                if (!controller.signal.aborted) {
                    setData(parseDashboard(response.data));
                }
            }).catch(failure => {
                if (controller.signal.aborted) {
                    return;
                }
                if ([401, 403].includes(failure.response?.status)) {
                    if (!DEMO_MODE) {
                        clearLiveSession();
                    }
                    navigate('/error?reason=auth', {replace: true});
                    return;
                }
                setError(failure instanceof TypeError
                    ? 'The dashboard received an unexpected response.'
                    : 'The dashboard could not be loaded.');
            });
        return () => controller.abort();
    }, [attempt, navigate, scenario]);

    if (error) {
        return (
            <main className="dashboard-status">
                <h1>Dashboard unavailable</h1>
                <p role="alert">{error}</p>
                <button className="btn btn-success s-green" type="button" onClick={() => {
                    setError('');
                    setAttempt(value => value + 1);
                }}>Try again</button>
            </main>
        );
    }
    if (!data) {
        return <main className="dashboard-status" role="status">Loading dashboard…</main>;
    }

    return (
        <main className="content-container dashboard-layout">
            <aside className="right-content" aria-label="Dashboard controls">
                <div className="options-container">
                    {DEMO_MODE && (
                        <div className="demo-account">
                            <span>Fictional account</span>
                            <strong>{({sparse: 'Iona Rill', empty: 'Tavi Dune'})[scenario] ?? 'Lin Vale'}</strong>
                            <label htmlFor="demo-scenario">Account scenario</label>
                            <select id="demo-scenario" className="form-select" value={scenario}
                                    onChange={event => onScenario(event.target.value)}>
                                {!Object.hasOwn(DEMO_SCENARIOS, scenario) && <option value={scenario}>Test scenario</option>}
                                {Object.entries(DEMO_SCENARIOS).map(([value, label]) => (
                                    <option key={value} value={value}>{label}</option>
                                ))}
                            </select>
                        </div>
                    )}
                    <h2 className="customize">Customize</h2>
                    <Options label="Data selection" values={VIEWS} selected={view} onSelect={setView}/>
                    {view === 'artists' && (
                        <Options label="Artist affinity period" values={PERIODS} selected={artistPeriod} onSelect={setArtistPeriod}/>
                    )}
                    {view === 'tracks' && (
                        <Options label="Track affinity period" values={PERIODS} selected={trackPeriod} onSelect={setTrackPeriod}/>
                    )}
                </div>
            </aside>
            <section className="left-content dashboard-panel" aria-labelledby="dashboard-panel-title">
                <h1 id="dashboard-panel-title">{VIEWS[view]}</h1>
                {view === 'artists' && <ArtistTable data={data['artists' + artistPeriod]}/>}
                {view === 'tracks' && <TrackTable data={data['tracks' + trackPeriod]}/>}
                {view === 'genres' && <Genres data={data.topSixGenres}/>}
                {view === 'summary' && (
                    <Wrapped artists={data.artistsShort} tracks={data.recommendations} minutes={data.minutes}
                             estimateStatus={data.estimateStatus}/>
                )}
            </section>
        </main>
    );
}

export default function Dash() {
    const [params, setParams] = useSearchParams();
    const scenario = DEMO_MODE ? params.get('scenario') || 'established' : null;
    return (
        <DashboardData key={scenario ?? 'legacy'} scenario={scenario}
                       onScenario={value => setParams({scenario: value})}/>
    );
}
