import React, {useState} from "react";
import ReactApexChart from "react-apexcharts";
import MediaArtwork from "./MediaArtwork";
import {estimatedHours, GAUGE_REFERENCE_MINUTES, listeningGauge} from "../utils/listeningAwareness";
import {DEMO_MODE} from "../utils/demoMode";

const ACTIVITIES = {
    learning: {
        label: 'Learn something',
        options: ['Try a lesson in a language you want to practice.', 'Choose a chapter of an audiobook or an educational podcast about a topic you care about.']
    },
    offline: {
        label: 'Take a media break',
        options: ['Read a few pages, take a quiet walk, or stretch.', 'Set aside time to reflect or catch up with someone.']
    },
    faith: {
        label: 'Faith-based learning',
        options: ['If it fits your interests, choose a lecture from a teacher or institution you trust.', 'Set aside a few minutes for reading or reflection.']
    }
};
const wholeNumber = new Intl.NumberFormat('en', {maximumFractionDigits: 0});
const decimal = new Intl.NumberFormat('en', {maximumFractionDigits: 1});

function MediaStrip({heading, entries, track = false}) {
    if (!entries?.length) {
        return (
            <div className="summary-strip">
                <h2>{heading}</h2>
                <p className="panel-message">{entries ? 'No items to show yet.' : 'This section is unavailable.'}</p>
            </div>
        );
    }
    return (
        <div className="summary-strip">
            <h2>{heading}</h2>
            <ul>
                {entries.map(item => (
                    <li key={item.id}>
                        <MediaArtwork item={item} track={track}/>
                        <span>{item.name}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

export default function Wrapped({artists, tracks, minutes, estimateStatus}) {
    const [choice, setChoice] = useState('learning');
    const hours = estimatedHours(minutes);
    const gauge = listeningGauge(minutes);
    const options = {
        chart: {type: 'radialBar', sparkline: {enabled: true}, animations: {enabled: false}},
        plotOptions: {radialBar: {
            startAngle: -90, endAngle: 90, track: {background: '#e7e7e7'},
            dataLabels: {name: {show: false}, value: {offsetY: -2, fontSize: '22px', show: false}}
        }},
        fill: {type: 'solid', colors: [gauge?.color]}
    };

    return (
        <div className="listening-summary">
            <section className="estimate-panel" aria-labelledby="estimate-heading">
                <h2 id="estimate-heading">Estimated annual listening</h2>
                {hours === null ? (
                    <p className="panel-message">
                        {estimateStatus === 'INSUFFICIENT' ? 'Not enough ranked tracks to calculate an estimate.' : 'The listening estimate is unavailable.'}
                    </p>
                ) : (
                    <>
                        <div className="estimate-chart" role="meter" aria-label="Listening awareness gauge"
                             aria-valuemin={0} aria-valuemax={GAUGE_REFERENCE_MINUTES}
                             aria-valuenow={Math.min(minutes, GAUGE_REFERENCE_MINUTES)}
                             aria-valuetext={wholeNumber.format(minutes) + ' estimated minutes on a 25,000-minute reference'}>
                            <div aria-hidden="true">
                                <ReactApexChart options={options} series={[gauge.percent]} type="radialBar" height={132}/>
                            </div>
                        </div>
                        <p className="estimate-number"><strong>{wholeNumber.format(minutes)}</strong> minutes</p>
                        <p className="estimate-hours">About {decimal.format(hours)} hours</p>
                    </>
                )}
                <p className="panel-note">An approximation from ranked track lengths, scaled to a year. Actual playback time may differ.</p>
                {gauge && <p className="panel-note">The gauge uses a 25,000-minute reference.</p>}
            </section>
            {DEMO_MODE && (
                <section className="listening-options" aria-labelledby="listening-options-heading">
                    <h2 id="listening-options-heading">Constructive alternatives</h2>
                    <p>Consider listening to less music and using some of that time for learning, reflection, or other meaningful activities.</p>
                    <div className="choice-buttons" role="group" aria-label="Alternatives">
                        {Object.entries(ACTIVITIES).map(([id, activity]) => (
                            <button key={id} type="button" aria-pressed={choice === id} onClick={() => setChoice(id)}>
                                {activity.label}
                            </button>
                        ))}
                    </div>
                    <ul aria-live="polite">{ACTIVITIES[choice].options.map(option => <li key={option}>{option}</li>)}</ul>
                </section>
            )}
            <MediaStrip heading="Top artists · 4 weeks" entries={artists}/>
            <MediaStrip heading="Listening-based recommendations" entries={tracks} track/>
        </div>
    );
}
