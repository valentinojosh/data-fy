import React from 'react';
import {Link} from 'react-router-dom';
import {DEMO_MODE} from '../utils/demoMode';

export default function Privacy() {
    return (
        <main className="dashboard-status">
            <h1>Privacy information</h1>
            {DEMO_MODE ? (
                <p>The demonstration uses fictional account data generated locally. Scenario data stays in the current page
                    and is cleared when you leave the dashboard.</p>
            ) : (
                <p>The retired Spotify integration uses a browser-held access token while accessing a user's authorized
                    listening information. Signing out clears Datafy's local keys. Connected app permissions are managed in
                    your Spotify account.</p>
            )}
            <Link to="/">Go home</Link>
        </main>
    );
}
