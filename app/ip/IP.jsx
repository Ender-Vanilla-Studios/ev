'use client';
import React, { useState } from "react";
import Footer from "../menu/Footer.jsx";
import Header from "../menu/Header.jsx";

export default function Home() {
    const [copied, setCopied] = useState("");

    const copy = (text, type) => {
        navigator.clipboard.writeText(text);
        setCopied(type);
        setTimeout(() => setCopied(""), 1500);
    };

    return (
        <div className="App" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <Header />
            <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem 1rem' }}>
                <div className="center-hor" style={{ width: '100%', maxWidth: '550px', textAlign: 'center' }}>
                    
                    <h1 style={{ fontSize: '2.2rem', marginBottom: '1.5rem', fontWeight: 700 }}>
                        IP сервера
                    </h1>

                    <div className="mlg-v1" style={{ textAlign: 'left', width: '100%', maxWidth: 'none', boxSizing: 'border-box', padding: '2rem 2rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                            <h2 style={{ fontSize: '1.3rem', margin: 0 }}>🌍 Основной сервер</h2>
                            <span style={{ fontSize: '0.8rem', padding: '0.2rem 0.6rem', borderRadius: '1rem', background: 'rgba(46, 213, 115, 0.15)', color: '#2ed573', fontWeight: 600 }}>
                                Онлайн
                            </span>
                        </div>

                        <p className="server-ip" style={{ fontSize: '1.15rem', fontWeight: 600, margin: '0 0 1.25rem 0', opacity: 0.95, letterSpacing: '0.5px' }}>
                            JE: <span style={{ fontFamily: 'monospace', background: 'rgba(0, 0, 0, 0.25)', padding: '0.25rem 0.6rem', borderRadius: '0.5rem', userSelect: 'all' }}>je.ender-vanilla.cc</span>
                        </p>

                        <div className="button-group">
                            <button
                                className="mlg-v1-button"
                                onClick={() => copy("je.ender-vanilla.cc", "je")}
                                style={{ width: '100%', cursor: 'pointer' }}
                            >
                                {copied === "je" ? "✅ Скопировано" : "Скопировать JE"}
                            </button>
                        </div>
                    </div>

                </div>
            </main>
            <Footer />
        </div>
    );
}
