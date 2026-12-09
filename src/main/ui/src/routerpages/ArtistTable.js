import React from 'react';
import MediaArtwork from './MediaArtwork';

const ArtistTable = ({data}) => {
    if (!data?.length) {
        return <p className="panel-message">{data ? 'No ranked artists for this period.' : 'Artist rankings are unavailable.'}</p>;
    }
    return (
        <table className="rank-table">
            <caption className="visually-hidden">Ranked artists</caption>
            <tbody>
            {data.map((item, index) => (
                <tr key={item.id}>
                    <td className="imageCell"><MediaArtwork item={item}/></td>
                    <th scope="row" className="textCell">{index + 1}. {item.name}</th>
                </tr>
            ))}
            </tbody>
        </table>
    );
};

export default ArtistTable;
