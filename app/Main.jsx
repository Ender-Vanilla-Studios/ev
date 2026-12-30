'use client';
import Header from "./menu/Header.jsx";
import Footer from "./menu/Footer.jsx";
import Link from "next/link";
import React from "react";

function Main() {
    return (
        <div className="App">
            <Header />
            <main>
                <div className="center-hor" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2rem 1rem' }}>
                    
                    {/* Hero Section */}
                    <div style={{ textAlign: 'center', maxWidth: '800px', margin: '2rem 0 3rem' }}>
                        <h1 style={{ fontSize: '2.5rem', marginBottom: '1rem', fontWeight: 700 }}>
                            Ender Vanilla
                        </h1>
                        <p style={{ fontSize: '1.25rem', opacity: 0.9, marginBottom: '1.5rem', lineHeight: 1.6 }}>
                            Безвайповая ламповая ванилла с RP и QoL фичами. <br />
                            Наша главная цель — подарить хорошее настроение и помочь найти друзей. 🎂 Работаем с 8 февраля 2023!
                        </p>
                        
                        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap', marginTop: '1.5rem' }}>
                            <a 
                                href="https://discord.gg/r4bSc5HfdD" 
                                target="_blank" 
                                rel="noopener noreferrer" 
                                className="mlg-v1-button"
                                style={{ textDecoration: 'none', display: 'inline-block' }}
                            >
                                Войти в Discord
                            </a>
                            <Link 
                                href="/ip" 
                                className="mlg-v1-button"
                                style={{ textDecoration: 'none', display: 'inline-block' }}
                            >
                                Узнать IP
                            </Link>
                        </div>
                    </div>

                    {/* How to Play Card (LotusCraft style 3 steps) */}
                    <div className="mlg-v1" style={{ textAlign: 'left', width: '100%', maxWidth: '60rem', boxSizing: 'border-box', marginBottom: '2.5rem' }}>
                        <h2 style={{ textAlign: 'center', marginBottom: '2rem' }}>Как начать играть?</h2>
                        
                        <div style={{ marginBottom: '1.5rem' }}>
                            <p style={{ fontWeight: 600, fontSize: '1.1rem', marginBottom: '0.3rem' }}>Шаг 1. Изучите правила и вики</p>
                            <p style={{ opacity: 0.85, fontSize: '0.95rem' }}>
                                Обязательно ознакомьтесь с <Link href={"/rules"} style={{ color: '#d0d0ff', textDecoration: 'underline' }}>правилами</Link> и загляните в <Link href={"/wiki"} style={{ color: '#d0d0ff', textDecoration: 'underline' }}>вики</Link> сервера.
                            </p>
                        </div>

                        <div style={{ marginBottom: '1.5rem' }}>
                            <p style={{ fontWeight: 600, fontSize: '1.1rem', marginBottom: '0.3rem' }}>Шаг 2. Подайте заявку в Discord</p>
                            <p style={{ opacity: 0.85, fontSize: '0.95rem' }}>
                                Зайдите на наш <a href={"https://discord.gg/r4bSc5HfdD"} target="_blank" rel="noopener noreferrer" style={{ color: '#d0d0ff', textDecoration: 'underline' }}>Discord-сервер</a> и отправьте заявку на проходку.
                            </p>
                        </div>

                        <div>
                            <p style={{ fontWeight: 600, fontSize: '1.1rem', marginBottom: '0.3rem' }}>Шаг 3. Добро пожаловать!</p>
                            <p style={{ opacity: 0.85, fontSize: '0.95rem' }}>
                                После одобрения забирайте IP и станьте частью нашей истории.
                            </p>
                        </div>
                    </div>

                    {/* Features minimalist cards */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '2rem', width: '100%', maxWidth: '60rem', marginBottom: '3rem' }}>
                        <div className="mlg-v1" style={{ margin: '0', width: '100%', maxWidth: 'none', padding: '1.5rem', textAlign: 'center', boxSizing: 'border-box' }}>
                            <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem' }}>🌍 Без вайпов</h3>
                            <p style={{ fontSize: '0.9rem', opacity: 0.85 }}>Карта живёт вечно, ваши постройки в безопасности.</p>
                        </div>
                        <div className="mlg-v1" style={{ margin: '0', width: '100%', maxWidth: 'none', padding: '1.5rem', textAlign: 'center', boxSizing: 'border-box' }}>
                            <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem' }}>🗣 Plasmo Voice</h3>
                            <p style={{ fontSize: '0.9rem', opacity: 0.85 }}>Настоящий голосовой чат прямо в игре.</p>
                        </div>
                        <div className="mlg-v1" style={{ margin: '0', width: '100%', maxWidth: 'none', padding: '1.5rem', textAlign: 'center', boxSizing: 'border-box' }}>
                            <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem' }}>✨ Уютная атмосфера</h3>
                            <p style={{ fontSize: '0.9rem', opacity: 0.85 }}>Спокойный и ламповый сервер для хорошего отдыха.</p>
                        </div>
                    </div>

                </div>
            </main>
            <Footer/>
        </div>
    );
}

export default Main;
