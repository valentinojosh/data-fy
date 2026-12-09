import React, {useState} from 'react';
import {Link, useNavigate} from 'react-router-dom';
import axios from 'axios';
import {DEMO_MODE} from '../utils/demoMode';

export default function Login() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);

    async function login() {
        setLoading(true);
        try {
            const response = await axios.get(process.env.REACT_APP_URL + '/api/login', {timeout: 8000});
            const authorization = new URL(response.data);
            if (authorization.origin !== 'https://accounts.spotify.com' || authorization.pathname !== '/authorize') {
                throw new Error('Unexpected authorization endpoint');
            }
            window.location.replace(authorization.href);
        } catch {
            setLoading(false);
            navigate('/error?reason=auth');
        }
    }

    return (
        <main className="intro-layout">
            <div className="text-center">
                <h1 className="sign-in-head">{DEMO_MODE ? 'Explore a fictional listening account' : 'Visualize your Spotify data'}</h1>
                {DEMO_MODE ? (
                    <>
                        <p className="sign-in">See listening patterns, an annual estimate, and constructive alternatives.</p>
                        <Link to="/dash?scenario=established" className="btn btn-success btn-lg s-green">
                            Open demonstration
                        </Link>
                        <p className="sign-in-policy">Runs locally. No account or credentials needed.</p>
                    </>
                ) : (
                    <button className="btn btn-success btn-lg s-green" type="button" onClick={login} disabled={loading}>
                        {loading ? 'Loading…' : 'Sign in with Spotify'}
                    </button>
                )}
            </div>
        </main>
    );
}
