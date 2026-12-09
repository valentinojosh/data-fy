import React from "react";
import {Link, useSearchParams} from "react-router-dom";
import {DEMO_MODE} from "../utils/demoMode";

export default function Error() {
    const [params] = useSearchParams();
    const authentication = params.get('reason') === 'auth';

    return (
        <main className="dashboard-status">
            <h1>{authentication ? 'Access unavailable' : 'Page unavailable'}</h1>
            <p role="alert">
                {authentication
                    ? DEMO_MODE ? 'This scenario simulates a denied request. Return to the demonstration to try again.'
                        : 'Authorization could not be completed. Please return to sign in.'
                    : 'Return to the start to continue.'}
            </p>
            <Link to="/" className="btn btn-success s-green">Go home</Link>
        </main>
    );
}
