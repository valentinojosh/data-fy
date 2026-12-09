import React from 'react';
import MediaArtwork from './MediaArtwork';

const TrackTable = ({data}) => {
    if (!data?.length) {
        return <p className="panel-message">{data ? 'No ranked tracks for this period.' : 'Track rankings are unavailable.'}</p>;
    }
    return (
        <table className="rank-table">
            <caption className="visually-hidden">Ranked tracks</caption>
            <tbody>
            {data.map((item, index) => (
                <tr key={item.id}>
                    <td className="imageCell"><MediaArtwork item={item} track/></td>
                    <th scope="row" className="textCell">
                        {index + 1}. {item.name}
                        {item.artists?.[0]?.name && <small>{item.artists[0].name}</small>}
                    </th>
                </tr>
            ))}
            </tbody>
        </table>
    );
};

export default TrackTable;
