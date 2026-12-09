import React, {useState} from 'react';
import {DEMO_MODE} from '../utils/demoMode';

export default function MediaArtwork({item, track = false}) {
    const [failed, setFailed] = useState(false);
    const image = (track ? item.album : item)?.images?.[0]?.url;
    const isAllowed = typeof image === 'string' &&
        (DEMO_MODE ? /^\/demo-art\/\d+\.svg$/.test(image) : image.startsWith('https://'));
    if (!isAllowed || failed) {
        return <span className="media-placeholder" aria-hidden="true">{item.name.slice(0, 1)}</span>;
    }

    const art = <img className="media-artwork" src={image} alt="" width="120" height="120"
                     onError={() => setFailed(true)}/>;
    const link = item.externalUrls?.externalUrls?.spotify;
    if (!DEMO_MODE && typeof link === 'string' && link.startsWith('https://open.spotify.com/')) {
        return <a href={link} target="_blank" rel="noreferrer" aria-label={item.name + ' on Spotify'}>{art}</a>;
    }
    return art;
}
