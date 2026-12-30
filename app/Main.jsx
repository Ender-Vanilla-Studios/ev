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
                <div className="center-hor">
                    <h1>Ender Vanilla - Без вайповая ламповая ванилла с RP и QoL фичами</h1>
                    <h3><b>Наша главная цель</b> дать игрокам <b>хорошее настроение</b> и <b>возможность найти
                        друзей</b></h3>
                    <h3>🎂 Работаем с  8 февраля 2023!<br /></h3>

                    <div className="mlg-v1">
                        <h2>Как начать играть?</h2>

                        <div  style={{ textAlign: 'left' }}>
                            <p><b>Шаг 1.</b> Обязательно ознакомьтесь с нашими <Link href={"/rules"}>правилами</Link> и загляните в <Link href={"/wiki"}>вики</Link>, чтобы узнать все фичи сервера</p>
                            <p><b>Шаг 2.</b> Зайдите в наш <a href={"https://discord.gg/r4bSc5HfdD"} target="_blank" rel="noopener noreferrer">Discord-сервер</a> и подайте заявку на проходку в специальном канале</p>
                            <p><b>Шаг 3.</b> После одобрения заявки заходите <Link href={"/ip"}>IP-адрес</Link> и добро пожаловать в нашу историю!</p>
                        </div>

                        </div>
                </div>
            </main>
            <Footer/>
        </div>
    );
}

export default Main;