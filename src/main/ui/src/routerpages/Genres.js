import React from "react";
import ReactApexChart from "react-apexcharts";

export default function Genres({data}) {
    const labels = Object.keys(data ?? {});
    if (!labels.length) {
        return <p className="panel-message">{data ? 'No genres to rank yet.' : 'Genre rankings are unavailable.'}</p>;
    }

    const options = {
        chart: {type: 'polarArea', animations: {enabled: false}},
        labels,
        colors:['#9b59b6', '#2980b9', '#27ae60', '#f39c12', '#c0392b', '#7f8c8d'],
        stroke: {colors: ['#fff']},
        fill: {opacity: 0.8},
        legend: {position: 'bottom', onItemClick: {toggleDataSeries: false}},
        tooltip: {y: {formatter: value => value + ' points'}}
    };

    return (
        <div className="genre-panel">
            <p className="panel-note">Scores combine long-term top artists and artists in recent plays.</p>
            <div aria-hidden="true">
                <ReactApexChart options={options} series={Object.values(data)} type="polarArea" height={345}/>
            </div>
            <ul className="visually-hidden" aria-label="Weighted genre scores">
                {labels.map(genre => <li key={genre}>{genre}, {data[genre]} points</li>)}
            </ul>
        </div>
    );
}
