'use client';
import React, { useState, useEffect, useMemo, Suspense } from "react";
import { useSearchParams, useRouter } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import Footer from "../menu/Footer.jsx";
import Header from "../menu/Header.jsx";

function WikiContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const articleParam = searchParams.get('article');

    const [articles, setArticles] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [activeArticle, setActiveArticle] = useState("");
    const [content, setContent] = useState("");
    const [currentInfo, setCurrentInfo] = useState({ title: "", author: "" });
    const [loading, setLoading] = useState(false);

    // Загружаем список статей при старте
    useEffect(() => {
        fetch('/wiki/manifest.json')
            .then(res => res.json())
            .then(data => {
                setArticles(data);
                const target = articleParam && data.includes(articleParam) ? articleParam : data[0];
                if (target) {
                    loadArticle(target, false);
                }
            })
            .catch(err => console.error("Ошибка загрузки манифеста", err));
    }, [articleParam]);

    // Фильтрация статей по поисковому запросу
    const filteredArticles = useMemo(() => {
        return articles.filter(file => {
            const displayName = file.split('$')[0].replace(/([A-Z])/g, ' $1').toLowerCase();
            return displayName.includes(searchQuery.toLowerCase());
        });
    }, [articles, searchQuery]);

    const loadArticle = async (fileName, updateUrl = true) => {
        if (!fileName) return;
        setLoading(true);
        setActiveArticle(fileName);

        if (updateUrl) {
            router.push(`/wiki?article=${encodeURIComponent(fileName)}`, { scroll: false });
        }

        const cleanName = fileName.replace('.md', '');
        const [title, author] = cleanName.split('$');

        try {
            const res = await fetch(`/wiki/${fileName}`);
            const text = await res.text();
            setContent(text);
            setCurrentInfo({ 
                title: title ? title.replace(/([A-Z])/g, ' $1').trim() : fileName, 
                author: author || 'Администрация' 
            });
        } catch (e) {
            setContent("Ошибка загрузки статьи.");
        }
        setLoading(false);
    };

    return (
        <>
            <Header />
            <div className="center-hor" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minHeight: '80vh', padding: '1rem' }}>

                <h1 style={{ marginTop: '20px', marginBottom: '25px' }}>Вики Ender Vanilla</h1>

                <div className="wiki-container" style={{ display: 'flex', gap: '20px', width: '90%', maxWidth: '1200px', alignItems: 'flex-start' }}>

                    {/* Боковое меню (Sidebar) */}
                    <div className="mlg-v1 wiki-sidebar" style={{ flex: '0 0 260px', textAlign: 'left', margin: '0', boxSizing: 'border-box' }}>
                        <h3 style={{ marginBottom: '12px' }}>Навигация</h3>
                        
                        {/* Поиск по статьям */}
                        <div style={{ marginBottom: '15px' }}>
                            <input 
                                type="text"
                                className="mlg-v1-input"
                                placeholder="Поиск статьи..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                style={{ fontSize: '0.9rem', padding: '10px 14px' }}
                            />
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '50vh', overflowY: 'auto', paddingRight: '4px' }}>
                            {filteredArticles.length > 0 ? (
                                filteredArticles.map((file, index) => {
                                    const displayName = file.split('$')[0].replace(/([A-Z])/g, ' $1');
                                    const isActive = activeArticle === file;
                                    return (
                                        <button
                                            key={index}
                                            className="mlg-v1-button"
                                            onClick={() => loadArticle(file)}
                                            style={{ 
                                                width: '100%', 
                                                textAlign: 'left', 
                                                fontSize: '0.9rem',
                                                background: isActive ? 'rgba(255, 255, 255, 0.15)' : undefined,
                                                borderColor: isActive ? 'rgba(255, 255, 255, 0.35)' : undefined,
                                                boxShadow: isActive ? '0 4px 15px rgba(0,0,0,0.3)' : undefined,
                                                fontWeight: isActive ? 700 : 500
                                            }}
                                        >
                                            {displayName}
                                        </button>
                                    );
                                })
                            ) : (
                                <p style={{ fontSize: '0.85rem', opacity: 0.7, textAlign: 'center', padding: '10px 0' }}>Ничего не найдено</p>
                            )}
                        </div>
                    </div>

                    {/* Окно со статьей */}
                    <div className="mlg-v1" style={{ flex: '1', textAlign: 'left', margin: '0', minHeight: '450px', width: '100%', boxSizing: 'border-box' }}>
                        {loading ? (
                            <div style={{ textAlign: 'center', paddingTop: '120px' }}>
                                <h3>Загрузка статьи...</h3>
                            </div>
                        ) : currentInfo.title ? (
                            <div>
                                <h2>{currentInfo.title}</h2>
                                <p style={{ fontSize: '0.8rem', opacity: 0.6, marginBottom: '20px' }}>
                                    Автор статьи: <span style={{ color: '#d0d0ff' }}>{currentInfo.author}</span>
                                </p>
                                <hr style={{ border: 'none', borderTop: '1px solid rgba(255,255,255,0.1)', margin: '15px 0' }} />
                                <div className="wiki-text-render">
                                    <ReactMarkdown>{content}</ReactMarkdown>
                                </div>
                            </div>
                        ) : (
                            <div style={{ textAlign: 'center', paddingTop: '120px' }}>
                                <h3>Выберите интересующую статью слева</h3>
                                <p style={{ opacity: 0.8, fontSize: '0.9rem' }}>Информация загружается напрямую с сервера Ender Vanilla</p>
                            </div>
                        )}
                    </div>
                </div>

            </div>
            <Footer />

            <style jsx global>{`
                /* Стабилизация скроллбара, чтобы страница не дергалась при переключении контента */
                html {
                    scrollbar-gutter: stable;
                    overflow-y: scroll;
                }

                .wiki-text-render img {
                    max-width: 100%;
                    border-radius: 15px;
                    margin: 10px 0;
                    border: 1px solid rgba(255,255,255,0.1);
                }
                .wiki-text-render p {
                    margin-bottom: 15px;
                    line-height: 1.6;
                }
                .wiki-text-render h3 {
                    margin-top: 25px;
                    margin-bottom: 10px;
                }
                .wiki-text-render code {
                    background: rgba(255,255,255,0.1);
                    padding: 2px 6px;
                    border-radius: 5px;
                }
                .wiki-text-render a {
                    color: #d0d0ff;
                    text-decoration: underline;
                }
                @media (max-width: 768px) {
                    .wiki-container {
                        flex-direction: column !important;
                    }
                    .wiki-sidebar {
                        flex: none !important;
                        width: 100% !important;
                    }
                }
            `}</style>
        </>
    );
}

export default function Wiki() {
    return (
        <Suspense fallback={<div>Загрузка...</div>}>
            <WikiContent />
        </Suspense>
    );
}

