'use client';
import React, { useState, useRef, useEffect, useMemo, useCallback } from "react";
import Footer from "../menu/Footer.jsx";
import Header from "../menu/Header.jsx";

export default function MapViewer() {
    const [worlds, setWorlds] = useState([]);
    const [currentWorldId, setCurrentWorldId] = useState("overworld");
    const [selectedMarker, setSelectedMarker] = useState(null);
    const [hoveredMarkerId, setHoveredMarkerId] = useState(null);

    const containerRef = useRef(null);
    const canvasRef = useRef(null);
    const coordsHudRef = useRef(null);
    const markerRefs = useRef(new Map());

    // Камера в ref для 0 React ре-рендеров при перетаскивании и зуме (120 FPS)
    const viewRef = useRef({ x: 0, y: 0, scale: 0.25 });
    const dragRef = useRef({ active: false, startX: 0, startY: 0 });
    const pinchRef = useRef({ active: false, startDist: 0, startScale: 0.25 });

    // Кэш картинок и уменьшенных 256x256 мипмапов для GPU-оптимизации
    const tileCacheRef = useRef(new Map()); // src -> { img, mipmap }
    const rafPendingRef = useRef(false);
    const tileSize = 1024;

    // Загружаем конфиг миров и тайлов из манифеста
    useEffect(() => {
        fetch('/img/map/manifest.json')
            .then(res => res.json())
            .then(data => {
                if (data && data.worlds) {
                    setWorlds(data.worlds);
                }
            })
            .catch(err => console.error("Ошибка загрузки манифеста карты", err));
    }, []);

    const currentWorld = useMemo(() => {
        return worlds.find(w => w.id === currentWorldId) || worlds[0] || { name: "", markers: [], tiles: [] };
    }, [worlds, currentWorldId]);

    // Вычисляем границы мира на основе реальных координат x и z тайлов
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

    // Прямое обновление позиций маркеров в DOM без ре-рендера React
    const updateMarkersDOM = useCallback(() => {
        const markers = currentWorld.markers || [];
        const { x, y, scale } = viewRef.current;
        for (let i = 0; i < markers.length; i++) {
            const m = markers[i];
            const el = markerRefs.current.get(m.id);
            if (el) {
                const screenX = x + (m.x - minX) * scale;
                const screenY = y + (m.z - minZ) * scale;
                el.style.transform = `translate3d(${screenX}px, ${screenY}px, 0) translate(-50%, -50%)`;
            }
        }
    }, [currentWorld, minX, minZ]);

    // Отрисовка Canvas
    const drawFrame = useCallback(() => {
        rafPendingRef.current = false;
        const canvas = canvasRef.current;
        const container = containerRef.current;
        if (!canvas || !container) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const width = container.clientWidth;
        const height = container.clientHeight;
        if (width === 0 || height === 0) return;

        const targetW = Math.floor(width * dpr);
        const targetH = Math.floor(height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;

        ctx.save();
        ctx.scale(dpr, dpr);

        ctx.fillStyle = '#0b0614';
        ctx.fillRect(0, 0, width, height);

        const { x: vx, y: vy, scale } = viewRef.current;
        ctx.imageSmoothingEnabled = scale < 1.25;
        const useMipmap = scale < 0.35;

        const tiles = currentWorld.tiles || [];
        for (let i = 0; i < tiles.length; i++) {
            const tile = tiles[i];
            const tileLeft = tile.x - minX;
            const tileTop = tile.z - minZ;

            const sx = Math.round(vx + tileLeft * scale);
            const sy = Math.round(vy + tileTop * scale);
            const ex = Math.round(vx + (tileLeft + tileSize) * scale);
            const ey = Math.round(vy + (tileTop + tileSize) * scale);

            // Viewport culling
            if (ex < 0 || sx > width || ey < 0 || sy > height) continue;

            const src = `/img/map/${currentWorldId}/${tile.filename}`;
            const entry = tileCacheRef.current.get(src);
            if (entry) {
                const source = (useMipmap && entry.mipmap) ? entry.mipmap : entry.img;
                if (source) {
                    ctx.drawImage(source, sx, sy, ex - sx, ey - sy);
                }
            }
        }

        ctx.restore();
        updateMarkersDOM();
    }, [currentWorld, currentWorldId, minX, minZ, updateMarkersDOM]);

    const scheduleRender = useCallback(() => {
        if (!rafPendingRef.current) {
            rafPendingRef.current = true;
            requestAnimationFrame(drawFrame);
        }
    }, [drawFrame]);

    const resetToSpawn = useCallback(() => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const initialScale = rect.width < 600 ? 0.12 : 0.25;
        viewRef.current = {
            scale: initialScale,
            x: rect.width / 2 - spawnLeft * initialScale,
            y: rect.height / 2 - spawnTop * initialScale
        };
        scheduleRender();
    }, [spawnLeft, spawnTop, scheduleRender]);

    useEffect(() => {
        resetToSpawn();
    }, [currentWorldId, resetToSpawn]);

    // Асинхронная предзагрузка тайлов + генерация лёгких 256x256 mipmap
    useEffect(() => {
        const tiles = currentWorld.tiles || [];
        let isCancelled = false;

        tiles.forEach(tile => {
            const src = `/img/map/${currentWorldId}/${tile.filename}`;
            if (!tileCacheRef.current.has(src)) {
                const img = new Image();
                img.src = src;
                const entry = { img: null, mipmap: null };
                tileCacheRef.current.set(src, entry);

                const handleReady = () => {
                    if (isCancelled) return;
                    entry.img = img;
                    // Создаем 256x256 мипмап один раз для снижения нагрузки на GPU при отдалении
                    try {
                        const off = document.createElement('canvas');
                        off.width = 256;
                        off.height = 256;
                        const octx = off.getContext('2d');
                        octx.drawImage(img, 0, 0, 256, 256);
                        entry.mipmap = off;
                    } catch (e) {}
                    scheduleRender();
                };

                if (img.decode) {
                    img.decode().then(handleReady).catch(() => {
                        img.onload = handleReady;
                    });
                } else {
                    img.onload = handleReady;
                }
            }
        });

        scheduleRender();
        return () => { isCancelled = true; };
    }, [currentWorld, currentWorldId, scheduleRender]);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;
        const observer = new ResizeObserver(() => scheduleRender());
        observer.observe(container);
        return () => observer.disconnect();
    }, [scheduleRender]);

    // Зум к точке
    const zoomAtPoint = useCallback((factor, clientX, clientY) => {
        const container = containerRef.current;
        if (!container) return;
        const rect = container.getBoundingClientRect();
        const pointX = clientX !== undefined ? clientX - rect.left : rect.width / 2;
        const pointY = clientY !== undefined ? clientY - rect.top : rect.height / 2;

        const prev = viewRef.current;
        const newScale = Math.min(Math.max(prev.scale * factor, 0.03), 10);
        const ratio = newScale / prev.scale;
        viewRef.current = {
            scale: newScale,
            x: pointX - (pointX - prev.x) * ratio,
            y: pointY - (pointY - prev.y) * ratio
        };
        scheduleRender();
    }, [scheduleRender]);

    // Колесико мыши
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;
        const handleWheelNative = (e) => {
            e.preventDefault();
            const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
            zoomAtPoint(factor, e.clientX, e.clientY);
        };
        container.addEventListener('wheel', handleWheelNative, { passive: false });
        return () => container.removeEventListener('wheel', handleWheelNative);
    }, [zoomAtPoint]);

    // Обновление HUD координат напрямую через ref
    const updateCoordsHUD = useCallback((clientX, clientY) => {
        const container = containerRef.current;
        const hud = coordsHudRef.current;
        if (!container || !hud) return;
        const rect = container.getBoundingClientRect();
        const mouseX = clientX - rect.left;
        const mouseY = clientY - rect.top;
        const { x, y, scale } = viewRef.current;
        const worldX = Math.round((mouseX - x) / scale + minX);
        const worldZ = Math.round((mouseY - y) / scale + minZ);
        hud.textContent = `X: ${worldX} | Z: ${worldZ}`;
        hud.style.opacity = '1';
    }, [minX, minZ]);

    // Мышь
    const handleMouseDown = (e) => {
        dragRef.current = { active: true, startX: e.clientX - viewRef.current.x, startY: e.clientY - viewRef.current.y };
        if (containerRef.current) containerRef.current.style.cursor = 'grabbing';
    };

    const handleMouseMove = (e) => {
        updateCoordsHUD(e.clientX, e.clientY);
        if (!dragRef.current.active) return;
        viewRef.current.x = e.clientX - dragRef.current.startX;
        viewRef.current.y = e.clientY - dragRef.current.startY;
        scheduleRender();
    };

    const handleMouseUp = () => {
        dragRef.current.active = false;
        if (containerRef.current) containerRef.current.style.cursor = 'grab';
    };

    const handleMouseLeave = () => {
        dragRef.current.active = false;
        if (containerRef.current) containerRef.current.style.cursor = 'grab';
        if (coordsHudRef.current) coordsHudRef.current.style.opacity = '0';
    };

    // Сенсорное управление (1 палец = Pan, 2 пальца = Pinch-to-Zoom)
    const handleTouchStart = (e) => {
        if (e.touches.length === 1) {
            const t = e.touches[0];
            dragRef.current = { active: true, startX: t.clientX - viewRef.current.x, startY: t.clientY - viewRef.current.y };
            pinchRef.current.active = false;
        } else if (e.touches.length === 2) {
            dragRef.current.active = false;
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            pinchRef.current = {
                active: true,
                startDist: Math.hypot(dx, dy),
                startScale: viewRef.current.scale
            };
        }
    };

    const handleTouchMove = (e) => {
        if (e.touches.length === 1 && dragRef.current.active) {
            const t = e.touches[0];
            viewRef.current.x = t.clientX - dragRef.current.startX;
            viewRef.current.y = t.clientY - dragRef.current.startY;
            updateCoordsHUD(t.clientX, t.clientY);
            scheduleRender();
        } else if (e.touches.length === 2 && pinchRef.current.active) {
            const t0 = e.touches[0];
            const t1 = e.touches[1];
            const dist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
            const centerX = (t0.clientX + t1.clientX) / 2;
            const centerY = (t0.clientY + t1.clientY) / 2;

            if (pinchRef.current.startDist > 0) {
                const targetScale = pinchRef.current.startScale * (dist / pinchRef.current.startDist);
                const clampedScale = Math.min(Math.max(targetScale, 0.03), 10);
                const factor = clampedScale / viewRef.current.scale;
                zoomAtPoint(factor, centerX, centerY);
            }
        }
    };

    const handleTouchEnd = (e) => {
        if (e.touches.length < 2) pinchRef.current.active = false;
        if (e.touches.length === 0) dragRef.current.active = false;
    };

    return (
        <div className="App" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', overflow: 'hidden' }}>
            <Header />
            
            <main className="map-main" style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', width: '100%' }}>
                
                {/* Чистый адаптивный GUI управления без лимита по ширине */}
                <div className="map-toolbar">
                    <div className="map-worlds">
                        <h2 className="map-title">Карта мира</h2>
                        <div className="map-world-buttons">
                            {worlds.map(w => (
                                <button
                                    key={w.id}
                                    className="mlg-v1-button map-btn"
                                    onClick={() => { setCurrentWorldId(w.id); setSelectedMarker(null); }}
                                    style={{
                                        background: currentWorldId === w.id ? 'rgba(255, 255, 255, 0.25)' : undefined,
                                        borderColor: currentWorldId === w.id ? 'rgba(255, 255, 255, 0.4)' : undefined
                                    }}
                                >
                                    {w.name}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="map-zoom-controls">
                        <button className="mlg-v1-button map-btn" onClick={() => zoomAtPoint(1.3)}>+</button>
                        {/*<button className="mlg-v1-button map-btn" onClick={resetToSpawn}>На спавн</button>*/}
                        <button className="mlg-v1-button map-btn" onClick={() => zoomAtPoint(1 / 1.3)}>-</button>
                    </div>
                </div>

                {/* Холст карты на всю ширину без боковых ограничений и отступов */}
                <div 
                    ref={containerRef}
                    className="map-viewport"
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseLeave}
                    onTouchStart={handleTouchStart}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={handleTouchEnd}
                >
                    <canvas
                        ref={canvasRef}
                        style={{ width: '100%', height: '100%', display: 'block' }}
                    />

                    {/* Слой компактных маркеров (полный текст появляется только при наведении или касании) */}
                    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
                        {currentWorld.markers && currentWorld.markers.map(m => {
                            const isHovered = hoveredMarkerId === m.id || selectedMarker?.id === m.id;
                            return (
                                <div 
                                    key={m.id}
                                    ref={(el) => {
                                        if (el) markerRefs.current.set(m.id, el);
                                        else markerRefs.current.delete(m.id);
                                    }}
                                    onMouseEnter={() => setHoveredMarkerId(m.id)}
                                    onMouseLeave={() => setHoveredMarkerId(null)}
                                    onClick={(e) => { e.stopPropagation(); setSelectedMarker(m); }}
                                    onTouchStart={(e) => { e.stopPropagation(); setSelectedMarker(m); }}
                                    className="map-marker-pin"
                                    style={{
                                        zIndex: isHovered ? 35 : 30
                                    }}
                                >
                                    <span className="pin-dot">📍</span>
                                    {isHovered && (
                                        <span className="pin-tooltip">{m.name}</span>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {/* Живые координаты под курсором (обновляются без React ре-рендеров) */}
                    <div 
                        ref={coordsHudRef}
                        className="mlg-v1 map-coords-hud"
                        style={{ opacity: 0, transition: 'opacity 0.15s ease' }}
                    >
                        X: 0 | Z: 0
                    </div>

                    {/* Модалка с информацией о маркере */}
                    {selectedMarker && (
                        <div className="mlg-v1 map-marker-modal">
                            <h3 style={{ fontSize: '1.15rem', marginBottom: '0.4rem', color: '#fff' }}>{selectedMarker.name}</h3>
                            <p style={{ fontSize: '0.9rem', opacity: 0.9, marginBottom: '0.7rem', color: '#f5f5f7' }}>{selectedMarker.description}</p>
                            <p style={{ fontSize: '0.8rem', opacity: 0.7, marginBottom: '1rem', fontFamily: 'monospace' }}>Координаты: X: {selectedMarker.x}, Z: {selectedMarker.z}</p>
                            <button className="mlg-v1-button" onClick={() => setSelectedMarker(null)} style={{ fontSize: '0.85rem', padding: '0.4rem 1rem' }}>Закрыть</button>
                        </div>
                    )}
                </div>

            </main>

            <Footer />

            <style jsx>{`
                .map-main {
                    padding: 0.5rem 0 0 0;
                }
                .map-toolbar {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    width: 100%;
                    padding: 0 1.25rem 0.75rem 1.25rem;
                    box-sizing: border-box;
                    z-index: 10;
                    flex-wrap: wrap;
                    gap: 0.75rem;
                }
                .map-worlds {
                    display: flex;
                    gap: 0.75rem;
                    align-items: center;
                    flex-wrap: wrap;
                }
                .map-title {
                    font-size: 1.25rem;
                    margin: 0;
                    font-weight: 700;
                }
                .map-world-buttons, .map-zoom-controls {
                    display: flex;
                    gap: 0.5rem;
                    flex-wrap: wrap;
                }
                .map-btn {
                    padding: 0.45rem 0.9rem !important;
                    font-size: 0.85rem !important;
                }
                .map-viewport {
                    flex: 1;
                    width: 100%;
                    min-height: 70vh;
                    position: relative;
                    overflow: hidden;
                    background: #0b0614;
                    border-top: 1px solid rgba(255, 255, 255, 0.12);
                    border-bottom: 1px solid rgba(255, 255, 255, 0.12);
                    cursor: grab;
                    user-select: none;
                    touch-action: none;
                }
                .map-marker-pin {
                    position: absolute;
                    top: 0;
                    left: 0;
                    pointer-events: auto;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    will-change: transform;
                }
                .pin-dot {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    width: 2rem;
                    height: 2rem;
                    border-radius: 50%;
                    background: linear-gradient(135deg, #9311bc, #531ca5);
                    border: 2px solid rgba(255, 255, 255, 0.75);
                    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.6);
                    font-size: 0.95rem;
                    transition: transform 0.2s ease;
                }
                .map-marker-pin:hover .pin-dot {
                    transform: scale(1.15);
                }
                .pin-tooltip {
                    position: absolute;
                    bottom: calc(100% + 6px);
                    left: 50%;
                    transform: translateX(-50%);
                    background: rgba(18, 9, 32, 0.92);
                    backdrop-filter: blur(10px);
                    color: #fff;
                    padding: 4px 10px;
                    border-radius: 0.75rem;
                    font-size: 0.8rem;
                    font-weight: 600;
                    white-space: nowrap;
                    border: 1px solid rgba(255, 255, 255, 0.25);
                    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5);
                    pointer-events: none;
                }
                .map-coords-hud {
                    position: absolute;
                    bottom: 14px;
                    right: 14px;
                    margin: 0 !important;
                    padding: 0.45rem 0.9rem !important;
                    min-width: auto !important;
                    width: auto !important;
                    font-size: 0.85rem;
                    font-family: monospace;
                    z-index: 35;
                    pointer-events: none;
                    background: rgba(15, 8, 28, 0.82) !important;
                }
                .map-marker-modal {
                    position: absolute;
                    bottom: 16px;
                    left: 16px;
                    margin: 0 !important;
                    padding: 1.25rem !important;
                    max-width: 300px;
                    min-width: auto !important;
                    width: calc(100% - 32px) !important;
                    text-align: left !important;
                    z-index: 40;
                    background: rgba(20, 10, 35, 0.88) !important;
                    backdrop-filter: blur(16px);
                    border: 1px solid rgba(255, 255, 255, 0.2);
                }

                @media (max-width: 768px) {
                    .map-toolbar {
                        padding: 0 0.75rem 0.5rem 0.75rem;
                        gap: 0.5rem;
                    }
                    .map-title {
                        display: none;
                    }
                    .map-btn {
                        padding: 0.35rem 0.65rem !important;
                        font-size: 0.78rem !important;
                    }
                    .map-viewport {
                        min-height: 72vh;
                    }
                    .map-coords-hud {
                        bottom: 10px;
                        right: 10px;
                        font-size: 0.75rem;
                        padding: 0.35rem 0.7rem !important;
                    }
                    .map-marker-modal {
                        bottom: 10px;
                        left: 10px;
                        width: calc(100% - 20px) !important;
                        max-width: none;
                    }
                }
            `}</style>
        </div>
    );
}
