'use client';
import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import Footer from "../menu/Footer.jsx";
import Header from "../menu/Header.jsx";

export default function MapViewer() {
    const [worlds, setWorlds] = useState([]);
    const [currentWorldId, setCurrentWorldId] = useState("overworld");
    const [view, setView] = useState({ x: 0, y: 0, scale: 0.25 });
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
    const [cursorCoords, setCursorCoords] = useState(null);
    const [selectedMarker, setSelectedMarker] = useState(null);
    const [loading, setLoading] = useState(true);

    const containerRef = useRef(null);
    const tileSize = 1024;

    // Загружаем конфиг миров и тайлов из манифеста
    useEffect(() => {
        fetch('/img/map/manifest.json')
            .then(res => res.json())
            .then(data => {
                if (data && data.worlds) {
                    setWorlds(data.worlds);
                }
                setLoading(false);
            })
            .catch(err => {
                console.error("Ошибка загрузки манифеста карты", err);
                setLoading(false);
            });
    }, []);

    const currentWorld = worlds.find(w => w.id === currentWorldId) || worlds[0] || { name: "", markers: [], tiles: [] };

    // Вычисляем границы мира на основе реальных координат x и z тайлов (каждый тайл 1024х1024 блоков)
    const { minX, minZ, mapWidth, mapHeight, spawnLeft, spawnTop } = useMemo(() => {
        const tiles = currentWorld.tiles || [];
        if (tiles.length === 0) {
            return { minX: -10000, minZ: -10000, mapWidth: 20480, mapHeight: 20480, spawnLeft: 10000, spawnTop: 10000 };
        }

        const xs = tiles.map(t => t.x);
        const zs = tiles.map(t => t.z);
        const minX = Math.min(...xs);
        const minZ = Math.min(...zs);
        const maxX = Math.max(...xs);
        const maxZ = Math.max(...zs);

        const mapWidth = (maxX - minX) + tileSize;
        const mapHeight = (maxZ - minZ) + tileSize;

        // Позиция Спавна (0, 0) в пикселях от верхнего левого угла карты
        const spawnLeft = 0 - minX;
        const spawnTop = 0 - minZ;

        return { minX, minZ, mapWidth, mapHeight, spawnLeft, spawnTop };
    }, [currentWorld]);

    const resetToSpawn = useCallback(() => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const initialScale = 0.25;
        setView({
            scale: initialScale,
            x: rect.width / 2 - spawnLeft * initialScale,
            y: rect.height / 2 - spawnTop * initialScale
        });
    }, [spawnLeft, spawnTop]);

    // Центрируем на спавне (0, 0) при загрузке или смене мира
    useEffect(() => {
        resetToSpawn();
    }, [currentWorldId, resetToSpawn]);

    // Зум к конкретной точке (курсору или центру экрана)
    const zoomAtPoint = useCallback((factor, clientX, clientY) => {
        const container = containerRef.current;
        if (!container) return;
        const rect = container.getBoundingClientRect();
        const pointX = clientX !== undefined ? clientX - rect.left : rect.width / 2;
        const pointY = clientY !== undefined ? clientY - rect.top : rect.height / 2;

        setView(prev => {
            const newScale = Math.min(Math.max(prev.scale * factor, 0.03), 8);
            const ratio = newScale / prev.scale;
            return {
                scale: newScale,
                x: pointX - (pointX - prev.x) * ratio,
                y: pointY - (pointY - prev.y) * ratio
            };
        });
    }, []);

    // Колесико мыши — зум строго в точку под курсором
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const handleWheelNative = (e) => {
            e.preventDefault();
            const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
            zoomAtPoint(factor, e.clientX, e.clientY);
        };

        container.addEventListener('wheel', handleWheelNative, { passive: false });
        return () => {
            container.removeEventListener('wheel', handleWheelNative);
        };
    }, [zoomAtPoint]);

    const handleMouseDown = (e) => {
        setIsDragging(true);
        setDragStart({ x: e.clientX - view.x, y: e.clientY - view.y });
    };

    const handleMouseMove = (e) => {
        const container = containerRef.current;
        if (container) {
            const rect = container.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;
            // Пересчет экранных координат курсора в реальные координаты блоков Minecraft (X, Z)
            const worldX = Math.round((mouseX - view.x) / view.scale + minX);
            const worldZ = Math.round((mouseY - view.y) / view.scale + minZ);
            setCursorCoords({ x: worldX, z: worldZ });
        }

        if (!isDragging) return;
        setView(prev => ({
            ...prev,
            x: e.clientX - dragStart.x,
            y: e.clientY - dragStart.y
        }));
    };

    const handleMouseUp = () => {
        setIsDragging(false);
    };

    const handleMouseLeave = () => {
        setIsDragging(false);
        setCursorCoords(null);
    };

    return (
        <div className="App" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', overflow: 'hidden' }}>
            <Header />
            
            <main style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', padding: '1rem' }}>
                
                {/* Панель управления и выбора мира (MLG v1 стиль) */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', maxWidth: '1200px', width: '100%', margin: '0 auto 1rem auto', zIndex: 10, flexWrap: 'wrap', gap: '1rem' }}>
                    <div className="mlg-v1" style={{ margin: 0, padding: '0.75rem 1.5rem', display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <h2 style={{ fontSize: '1.2rem', margin: 0 }}>Карта мира</h2>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            {worlds.map(w => (
                                <button
                                    key={w.id}
                                    className="mlg-v1-button"
                                    onClick={() => { setCurrentWorldId(w.id); setSelectedMarker(null); }}
                                    style={{
                                        padding: '0.4rem 0.8rem',
                                        fontSize: '0.85rem',
                                        background: currentWorldId === w.id ? 'rgba(255, 255, 255, 0.25)' : undefined,
                                        borderColor: currentWorldId === w.id ? 'rgba(255, 255, 255, 0.4)' : undefined
                                    }}
                                >
                                    {w.name}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Кнопки зума к центру экрана */}
                    <div className="mlg-v1" style={{ margin: 0, padding: '0.75rem 1rem', display: 'flex', gap: '0.5rem' }}>
                        <button className="mlg-v1-button" onClick={() => zoomAtPoint(1.3)} style={{ padding: '0.4rem 0.8rem' }}>+</button>
                        <button className="mlg-v1-button" onClick={resetToSpawn} style={{ padding: '0.4rem 0.8rem' }}>На спавн</button>
                        <button className="mlg-v1-button" onClick={() => zoomAtPoint(1 / 1.3)} style={{ padding: '0.4rem 0.8rem' }}>-</button>
                    </div>
                </div>

                {/* Холст карты */}
                <div 
                    ref={containerRef}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseLeave}
                    style={{
                        flex: 1,
                        width: '100%',
                        maxWidth: '1200px',
                        height: '65vh',
                        margin: '0 auto',
                        position: 'relative',
                        overflow: 'hidden',
                        borderRadius: '1.75rem',
                        border: '1px solid rgba(255, 255, 255, 0.15)',
                        background: '#0b0614',
                        backdropFilter: 'blur(12px)',
                        cursor: isDragging ? 'grabbing' : 'grab',
                        boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
                        userSelect: 'none'
                    }}
                >
                    <div 
                        style={{
                            position: 'absolute',
                            top: '0px',
                            left: '0px',
                            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
                            transformOrigin: '0 0',
                            width: `${mapWidth}px`,
                            height: `${mapHeight}px`
                        }}
                    >
                        {/* Рендеринг PNG-тайлов строго стык в стык без наложения (1024x1024) */}
                        {currentWorld.tiles && currentWorld.tiles.map((tile, idx) => {
                            const tileLeft = tile.x - minX;
                            const tileTop = tile.z - minZ;

                            return (
                                <img
                                    key={idx}
                                    src={`/img/map/${currentWorldId}/${tile.filename}`}
                                    alt={tile.filename}
                                    draggable={false}
                                    style={{
                                        position: 'absolute',
                                        left: `${tileLeft}px`,
                                        top: `${tileTop}px`,
                                        width: `${tileSize}px`,
                                        height: `${tileSize}px`,
                                        display: 'block',
                                        imageRendering: view.scale > 1.5 ? 'pixelated' : 'auto'
                                    }}
                                    onError={(e) => { e.target.style.display = 'none'; }}
                                />
                            );
                        })}

                        {/* Интерактивные маркеры (сохраняют читаемый размер при любом зуме) */}
                        {currentWorld.markers && currentWorld.markers.map(m => {
                            const markerLeft = m.x - minX;
                            const markerTop = m.z - minZ;

                            return (
                                <div 
                                    key={m.id}
                                    onClick={(e) => { e.stopPropagation(); setSelectedMarker(m); }}
                                    style={{
                                        position: 'absolute',
                                        left: `${markerLeft}px`,
                                        top: `${markerTop}px`,
                                        background: 'linear-gradient(135deg, #9311bc, #531ca5)',
                                        color: '#fff',
                                        padding: '6px 14px',
                                        borderRadius: '1.25rem',
                                        fontSize: '0.85rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        boxShadow: '0 6px 20px rgba(0,0,0,0.6)',
                                        border: '2px solid rgba(255,255,255,0.5)',
                                        zIndex: 30,
                                        whiteSpace: 'nowrap',
                                        transform: `translate(-50%, -50%) scale(${1 / view.scale})`
                                    }}
                                >
                                    📍 {m.name}
                                </div>
                            );
                        })}
                    </div>

                    {/* Живые координаты под курсором (HUD) */}
                    {cursorCoords && (
                        <div className="mlg-v1" style={{ position: 'absolute', bottom: '16px', right: '16px', margin: 0, padding: '0.5rem 1rem', fontSize: '0.85rem', fontFamily: 'monospace', zIndex: 35, pointerEvents: 'none', background: 'rgba(15, 8, 28, 0.8)' }}>
                            X: {cursorCoords.x} | Z: {cursorCoords.z}
                        </div>
                    )}

                    {/* Модалка с информацией о маркере */}
                    {selectedMarker && (
                        <div className="mlg-v1" style={{ position: 'absolute', bottom: '20px', left: '20px', margin: 0, padding: '1.5rem', maxWidth: '320px', textAlign: 'left', zIndex: 40, background: 'rgba(20, 10, 35, 0.85)', backdropFilter: 'blur(16px)', border: '1px solid rgba(255,255,255,0.2)' }}>
                            <h3 style={{ fontSize: '1.2rem', marginBottom: '0.5rem', color: '#fff' }}>{selectedMarker.name}</h3>
                            <p style={{ fontSize: '0.9rem', opacity: 0.9, marginBottom: '0.8rem', color: '#f5f5f7' }}>{selectedMarker.description}</p>
                            <p style={{ fontSize: '0.80rem', opacity: 0.7, marginBottom: '1.2rem', fontFamily: 'monospace' }}>Координаты: X: {selectedMarker.x}, Z: {selectedMarker.z}</p>
                            <button className="mlg-v1-button" onClick={() => setSelectedMarker(null)} style={{ fontSize: '0.85rem', padding: '0.4rem 1rem' }}>Закрыть</button>
                        </div>
                    )}
                </div>

                <div style={{ textAlign: 'center', marginTop: '0.75rem', opacity: 0.7, fontSize: '0.85rem' }}>
                    💡 Подсказка: зажмите левую кнопку мыши для перемещения по карте, используйте колесико для приближения в точку курсора.
                </div>

            </main>

            <Footer />
        </div>
    );
}
