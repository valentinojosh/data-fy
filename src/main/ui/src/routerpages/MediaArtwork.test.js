import React from 'react';
import {createRoot} from 'react-dom/client';
import {act} from 'react-dom/test-utils';
import MediaArtwork from './MediaArtwork';

let mockDemoMode;
jest.mock('../utils/demoMode', () => ({
    get DEMO_MODE() { return mockDemoMode; }
}));

const externalUrls = {externalUrls: {spotify: 'https://open.spotify.com/artist/fictional-fixture'}};
const remoteArtwork = {url: 'https://fixture.invalid/artwork.png'};

let host;
let root;

beforeEach(() => {
    global.IS_REACT_ACT_ENVIRONMENT = true;
    mockDemoMode = false;
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
});

afterEach(() => {
    act(() => root.unmount());
    host.remove();
    delete global.IS_REACT_ACT_ENVIRONMENT;
});

test.each([false, true])('ordinary artwork renders an accessible Spotify link (track: %p)', track => {
    const art = {images: [remoteArtwork]};
    const item = {name: 'Fictional item', externalUrls, ...(track ? {album: art} : art)};
    act(() => root.render(<MediaArtwork item={item} track={track}/>));

    const link = host.querySelector('a');
    expect(link.getAttribute('href')).toBe(externalUrls.externalUrls.spotify);
    expect(link.getAttribute('aria-label')).toBe('Fictional item on Spotify');
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noreferrer');
});

test('fictional artwork stays local and has no external link', () => {
    mockDemoMode = true;
    const item = {name: 'Fictional item', externalUrls, images: [{url: '/demo-art/1.svg'}]};
    act(() => root.render(<MediaArtwork item={item}/>));

    expect(host.querySelector('a')).toBeNull();
    expect(host.querySelector('img').getAttribute('src')).toBe('/demo-art/1.svg');
});

test('missing or invalid demo artwork falls back without a link', () => {
    mockDemoMode = true;
    const item = {name: 'Fictional item', externalUrls, images: [remoteArtwork]};
    act(() => root.render(<MediaArtwork item={item}/>));

    expect(host.querySelector('img,a')).toBeNull();
    expect(host.querySelector('.media-placeholder').textContent).toBe('F');
});
