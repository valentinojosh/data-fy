import {BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate} from "react-router-dom";
import React, {useState} from "react";
import {Container, Modal, Navbar} from "react-bootstrap";
import Login from "./routerpages/Login";
import Dash from "./routerpages/Dash";
import Privacy from "./routerpages/Privacy";
import Error from "./routerpages/Error";
import AuthCallbackComponent from "./routerpages/AuthCallbackComponent";
import {clearLiveSession, DEMO_MODE} from "./utils/demoMode";
import SpotifyLogo from "./Spotify_Logo_RGB_Black.png";
import "./css.css";

function Shell() {
    const [about, setAbout] = useState(false);
    const {pathname} = useLocation();
    const navigate = useNavigate();
    const showExit = pathname !== '/' && pathname !== '/privacy';

    function exitDashboard() {
        if (!DEMO_MODE) {
            clearLiveSession();
        }
        navigate('/', {replace: true});
    }

    return (
        <>
            <header className={DEMO_MODE ? 'demo-header' : undefined}>
                <Navbar className="nav-class px-2 sm:px-4 py-2">
                    <Container className="d-flex justify-content-center align-items-center">
                        <button type="button" className="i-button" aria-label="About Datafy" onClick={() => setAbout(true)}>
                            <svg aria-hidden="true" stroke="currentColor" fill="currentColor" strokeWidth="0"
                                 viewBox="0 0 24 24" height="25" width="25">
                                <path d="M12 2C6.486 2 2 6.486 2 12s4.486 10 10 10 10-4.486 10-10S17.514 2 12 2zm0 18c-4.411 0-8-3.589-8-8s3.589-8 8-8 8 3.589 8 8-3.589 8-8 8z"/>
                                <path d="M11 11h2v6h-2zm0-4h2v2h-2z"/>
                            </svg>
                        </button>
                        <Link to="/" className="font-['Ganache'] logo-text datafy-wordmark">Data-fy</Link>
                        {showExit && (
                            <button type="button" className="logout-button"
                                    aria-label={DEMO_MODE ? 'Exit demonstration' : 'Log out'} onClick={exitDashboard}>
                                <svg aria-hidden="true" stroke="currentColor" fill="currentColor" strokeWidth="0"
                                     viewBox="0 0 24 24" height="25" width="25">
                                    <path d="m2 12 5 4v-3h9v-2H7V8z"/>
                                    <path d="M13.001 2.999a8.938 8.938 0 0 0-6.364 2.637L8.051 7.05a6.953 6.953 0 0 1 4.95-2.051c3.86 0 7 3.141 7 7.001s-3.14 7.001-7 7.001a6.954 6.954 0 0 1-4.95-2.051l-1.414 1.414a8.94 8.94 0 0 0 6.364 2.637c4.962 0 9-4.038 9-9.001s-4.038-9.001-9-9.001z"/>
                                </svg>
                            </button>
                        )}
                    </Container>
                </Navbar>
                <hr className="one"/>
                {DEMO_MODE && <p className="demo-banner">Demonstration — Fictional Account Data</p>}
            </header>

            <Modal show={about} onHide={() => setAbout(false)} aria-labelledby="about-title" centered>
                <Modal.Header closeButton><Modal.Title id="about-title">About Data-fy</Modal.Title></Modal.Header>
                <Modal.Body>
                    <p>Data-fy is a listening analytics project designed, programmed, and originally tested by Josh Valentino.</p>
                    <p>The original frontend design was inspired by InstaFest.</p>
                    {DEMO_MODE && <p>This demonstration runs the application with fictional data generated locally.</p>}
                    <Link to="/privacy" onClick={() => setAbout(false)}>Privacy information</Link>
                </Modal.Body>
            </Modal>

            <Routes>
                <Route path="/" element={<Login/>}/>
                <Route path="/dash" element={<Dash/>}/>
                <Route path="/privacy" element={<Privacy/>}/>
                <Route path="/auth-callback" element={DEMO_MODE ? <Navigate to="/error?reason=auth" replace/> : <AuthCallbackComponent/>}/>
                <Route path="*" element={<Error/>}/>
            </Routes>

            <footer className="footer">
                {DEMO_MODE && <p className="integration-caption">Original integration</p>}
                <img className="integration-logo" src={SpotifyLogo} alt="Spotify"/>
                <p className="mt-2">Made by Josh Valentino</p>
            </footer>
        </>
    );
}

export default function AppRouter() {
    return <BrowserRouter><Shell/></BrowserRouter>;
}
