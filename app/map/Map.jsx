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
    const [loadedCount, setLoadedCount] = useState(0);

    const containerRef = useRef(null);
    const canvasRef = useRef(null);
    const imageCacheRef = useRef(new Map());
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

    const currentWorld = useMemo(() => {
        return worlds.find(w => w.id === currentWorldId) || worlds[0] || { name: "", markers: [], tiles: [] };
    }, [worlds, currentWorldId]);

    // Вычисляем границы мира на основе реальных координат x и z тайлов (каждый тайл 1024х1024 блоков)
    const { minX, minZ, spawnLeft, spawnTop } = useMemo(() => {
        const tiles = currentWorld.tiles || [];
        if (tiles.length === 0) {
            return { minX: -10000, minZ: -10000, spawnLeft: 10000, spawnTop: 10000 };
        }

        const xs = tiles.map(t => t.x);
        const zs = tiles.map(t => t.z);
        const minX = Math.min(...xs);
        const minZ = Math.min(...zs);

        return {
            minX,
            minZ,
            spawnLeft: 0 - minX,
            spawnTop: 0 - minZ
        };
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

    // Центрируем на спавне (0, 0) при смене мира
    useEffect(() => {
        resetToSpawn();
    }, [currentWorldId, resetToSpawn]);

    // Предзагрузка изображений тайлов для текущего мира
    useEffect(() => {
        const tiles = currentWorld.tiles || [];
        let isCancelled = false;

        tiles.forEach(tile => {
            const src = `/img/map/${currentWorldId}/${tile.filename}`;
            if (!imageCacheRef.current.has(src)) {
                const img = new Image();
                img.src = src;
                img.onload = () => {
                    if (!isCancelled) {
                        setLoadedCount(c => c + 1);
                    }
                };
                imageCacheRef.current.set(src, img);
            }
        });

        return () => {
            isCancelled = true;
        };
    }, [currentWorld, currentWorldId]);

    // Функция отрисовки Canvas с точным округлением до экранных пикселей (убирает швы без наложений)
    const drawCanvas = useCallback(() => {
        const canvas = canvasRef.current;
        const container = containerRef.current;
        if (!canvas || !container) return;

        const dpr = window.devicePixelRatio || 1;
        const width = container.clientWidth;
        const height = container.clientHeight;

        if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
        }

        const ctx = canvas.getContext('2d');
        ctx.save();
        ctx.scale(dpr, dpr);

        // Очищаем фон
        ctx.fillStyle = '#0b0614';
        ctx.fillRect(0, 0, width, height);

        // Отключаем размытие при приближении для чёткости пикселей майнкрафта
        ctx.imageSmoothingEnabled = view.scale < 1.25;

        const tiles = currentWorld.tiles || [];
        for (let i = 0; i < tiles.length; i++) {
            const tile = tiles[i];
            const tileLeft = tile.x - minX;
            const tileTop = tile.z - minZ;

            // Экранные координаты углов тайла (соседние тайлы сходятся в одном целом пикселе -> 0 швов и 0 наложений)
            const sx = Math.round(view.x + tileLeft * view.scale);
            const sy = Math.round(view.y + tileTop * view.scale);
            const ex = Math.round(view.x + (tileLeft + tileSize) * view.scale);
            const ey = Math.round(view.y + (tileTop + tileSize) * view.scale);

            // Viewport culling: не рисуем тайлы за пределами экрана
            if (ex < 0 || sx > width || ey < 0 || sy > height) {
                continue;
            }

            const src = `/img/map/${currentWorldId}/${tile.filename}`;
            const img = imageCacheRef.current.get(src);
            if (img && img.complete && img.naturalWidth > 0) {
                ctx.drawImage(img, sx, sy, ex - sx, ey - sy);
            }
        }

        ctx.restore();
    }, [currentWorld, currentWorldId, minX, minZ, view, loadedCount]);

    // Перерисовываем при изменении view, мира или загрузке новых тайлов
    useEffect(() => {
        const raf = requestAnimationFrame(drawCanvas);
        return () => cancelAnimationFrame(raf);
    }, [drawCanvas]);

    // Отслеживаем изменение размера окна/контейнера
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const observer = new ResizeObserver(() => {
            drawCanvas();
        });
        observer.observe(container);
        return () => observer.disconnect();
    }, [drawCanvas]);

    // Зум к конкретной точке (курсору или центру экрана)
    const zoomAtPoint = useCallback((factor, clientX, clientY) => {
        const container = containerRef.current;
        if (!container) return;
        const rect = container.getBoundingClientRect();
        const pointX = clientX !== undefined ? clientX - rect.left : rect.width / 2;
        const pointY = clientY !== undefined ? clientY - rect.top : rect.height / 2;

        setView(prev => {
            const newScale = Math.min(Math.max(prev.scale * factor, 0.03), 10);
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

    const handleMouseUp = () => setIsDragging(false);
    const handleMouseLeave = () => {
        setIsDragging(false);
        setCursorCoords(null);
    };

    return (
        <div className="App" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', overflow: 'hidden' }}>
            <Header />
            
            <main style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', padding: '1rem' }}>
                
                {/* Чистый GUI управления без обёртки .mlg-v1 */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', maxWidth: '1200px', width: '100%', margin: '0 auto 1rem auto', zIndex: 10, flexWrap: 'wrap', gap: '1rem' }}>
                    <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <h2 style={{ fontSize: '1.3rem', margin: 0, fontWeight: 700 }}>Карта мира</h2>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            {worlds.map(w => (
                                <button
                                    key={w.id}
                                    className="mlg-v1-button"
                                    onClick={() => { setCurrentWorldId(w.id); setSelectedMarker(null); }}
                                    style={{
                                        padding: '0.45rem 0.9rem',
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

                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button className="mlg-v1-button" onClick={() => zoomAtPoint(1.3)} style={{ padding: '0.45rem 0.9rem' }}>+</button>
                        <button className="mlg-v1-button" onClick={resetToSpawn} style={{ padding: '0.45rem 0.9rem' }}>На спавн</button>
                        <button className="mlg-v1-button" onClick={() => zoomAtPoint(1 / 1.3)} style={{ padding: '0.45rem 0.9rem' }}>-</button>
                    </div>
                </div>

                {/* Холст карты (HTML5 Canvas + поверх маркеры и HUD) */}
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
                        cursor: isDragging ? 'grabbing' : 'grab',
                        boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
                        userSelect: 'none'
                    }}
                >
                    <canvas
                        ref={canvasRef}
                        style={{
                            width: '100%',
                            height: '100%',
                            display: 'block'
                        }}
                    />

                    {/* Слой интерактивных маркеров поверх Canvas */}
                    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
                        {currentWorld.markers && currentWorld.markers.map(m => {
                            const screenX = view.x + (m.x - minX) * view.scale;
                            const screenY = view.y + (m.z - minZ) * view.scale;

                            return (
                                <div 
                                    key={m.id}
                                    onClick={(e) => { e.stopPropagation(); setSelectedMarker(m); }}
                                    style={{
                                        position: 'absolute',
                                        left: `${screenX}px`,
                                        top: `${screenY}px`,
                                        background: 'linear-gradient(135deg, #9311bc, #531ca5)',
                                        color: '#fff',
                                        padding: '6px 14px',
                                        borderRadius: '1.25rem',
                                        fontSize: '0.85rem',
                                        fontWeight: 700,
                                        cursor: 'pointer',
                                        pointerEvents: 'auto',
                                        boxShadow: '0 6px 20px rgba(0,0,0,0.6)',
                                        border: '2px solid rgba(255,255,255,0.5)',
                                        zIndex: 30,
                                        whiteSpace: 'nowrap',
                                        transform: 'translate(-50%, -50%)'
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
