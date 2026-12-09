import React, {useEffect} from 'react';
import axios from 'axios';
import {useNavigate} from 'react-router-dom';
import {clearLiveSession} from '../utils/demoMode';

export default function AuthCallbackComponent() {
    const navigate = useNavigate();

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');
        clearLiveSession();
        if (!code || params.has('error')) {
            navigate('/error?reason=auth', {replace: true});
            return;
        }

        const controller = new AbortController();
        axios.post(process.env.REACT_APP_URL + '/api/token', {code}, {signal: controller.signal, timeout: 8000})
            .then(response => {
                if (typeof response.data !== 'string' || !response.data.trim()) {
                    throw new Error('Unexpected authorization response');
                }
                localStorage.setItem('spotify_token', response.data);
                navigate('/dash', {replace: true});
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    navigate('/error?reason=auth', {replace: true});
                }
            });
        return () => controller.abort();
    }, [navigate]);

    return <main className="dashboard-status" role="status">Completing authorization…</main>;
}
