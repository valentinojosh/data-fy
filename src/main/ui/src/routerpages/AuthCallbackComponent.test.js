import React from 'react';
import {createRoot} from 'react-dom/client';
import {act} from 'react-dom/test-utils';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import axios from 'axios';
import AuthCallbackComponent from './AuthCallbackComponent';

jest.mock('axios', () => ({post: jest.fn()}));

let host;
let root;
const originalUrl = window.location.href;

beforeEach(() => {
    global.IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    axios.post.mockReset();
    localStorage.setItem('spotify_token', 'old-fictional-token');
    localStorage.setItem('objectData', 'old-fictional-dashboard');
    localStorage.setItem('unrelated', 'keep');
});

afterEach(() => {
    act(() => root.unmount());
    host.remove();
    localStorage.clear();
    window.history.replaceState({}, '', originalUrl);
    delete global.IS_REACT_ACT_ENVIRONMENT;
});

async function renderCallback(query) {
    const callback = '/auth-callback' + query;
    window.history.replaceState({}, '', callback);
    await act(async () => {
        root.render(
            <MemoryRouter initialEntries={[callback]} future={{v7_startTransition: true, v7_relativeSplatPath: true}}>
                <Routes>
                    <Route path="/auth-callback" element={<AuthCallbackComponent/>}/>
                    <Route path="/dash" element={<p>Dashboard reached</p>}/>
                    <Route path="/error" element={<p>Recovery reached</p>}/>
                </Routes>
            </MemoryRouter>
        );
    });
    expect(localStorage.getItem('objectData')).toBeNull();
    expect(localStorage.getItem('unrelated')).toBe('keep');
}

test('exchanges a fictional code, replaces the stale session and reaches the dashboard', async () => {
    axios.post.mockResolvedValue({data: 'fixture-access'});
    await renderCallback('?code=fixture-code');

    expect(axios.post).toHaveBeenCalledWith(expect.stringMatching(/\/api\/token$/), {code: 'fixture-code'},
        {signal: expect.any(AbortSignal), timeout: 8000});
    expect(localStorage.getItem('spotify_token')).toBe('fixture-access');
    expect(host.textContent).toBe('Dashboard reached');
});

test.each(['', '?error=access_denied&code=fixture-code'])(
    'clears the session and recovers without token exchange for %p', async query => {
        await renderCallback(query);

        expect(axios.post).not.toHaveBeenCalled();
        expect(localStorage.getItem('spotify_token')).toBeNull();
        expect(host.textContent).toBe('Recovery reached');
    }
);

test('clears the stale session and recovers from a failed token exchange', async () => {
    axios.post.mockRejectedValue(new Error('Synthetic transport failure'));
    await renderCallback('?code=fixture-code');

    expect(localStorage.getItem('spotify_token')).toBeNull();
    expect(host.textContent).toBe('Recovery reached');
});

test.each(['', '   ', null, {}])('rejects a successful response with an invalid token %p', async data => {
    axios.post.mockResolvedValue({data});
    await renderCallback('?code=fixture-code');

    expect(localStorage.getItem('spotify_token')).toBeNull();
    expect(host.textContent).toBe('Recovery reached');
});
