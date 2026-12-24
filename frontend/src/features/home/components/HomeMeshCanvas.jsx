import { useEffect, useRef } from "react";

function HomeMeshCanvas() {
    const canvasRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || typeof window === "undefined") return undefined;
        const ctx = canvas.getContext("2d");
        if (!ctx) return undefined;

        const reducedMotion =
            typeof window.matchMedia === "function" &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        const rand = (a, b) => a + Math.random() * (b - a);
        let width = 0;
        let height = 0;
        let linkDist = 105;
        let ptrDist = 150;
        let maxParticles = 96;
        let ptr = null;
        let rafId = 0;
        let lastTime = 0;
        const particles = [];

        const addParticle = (x, y, vx, vy, born = 0) => {
            particles.push({ x, y, vx, vy, born });
            if (particles.length > maxParticles) particles.shift();
        };

        const resize = () => {
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            linkDist = width < 821 ? 78 : 105;
            ptrDist = width < 821 ? 110 : 150;
            const targetCount = Math.max(32, Math.min(96, Math.round((width * height) / 16000)));
            maxParticles = targetCount + 40;
            while (particles.length < targetCount) {
                addParticle(rand(0, width), rand(0, height), rand(-11, 11), rand(-11, 11));
            }
            if (particles.length > maxParticles) {
                particles.length = maxParticles;
            }
        };

        const draw = (now) => {
            ctx.clearRect(0, 0, width, height);
            for (let a = 0; a < particles.length; a += 1) {
                for (let b = a + 1; b < particles.length; b += 1) {
                    const dx = particles[a].x - particles[b].x;
                    const dy = particles[a].y - particles[b].y;
                    if (Math.abs(dx) > linkDist || Math.abs(dy) > linkDist) continue;
                    const dist = Math.hypot(dx, dy);
                    if (dist > linkDist) continue;
                    const hue = 210 + Math.floor((particles[a].x / Math.max(1, width)) * 90);
                    ctx.strokeStyle = `hsla(${hue}, 90%, 75%, ${((1 - dist / linkDist) * 0.36).toFixed(2)})`;
                    ctx.lineWidth = 1;
                    ctx.beginPath();
                    ctx.moveTo(particles[a].x, particles[a].y);
                    ctx.lineTo(particles[b].x, particles[b].y);
                    ctx.stroke();
                }
            }

            if (ptr) {
                for (const p of particles) {
                    const dist = Math.hypot(p.x - ptr.x, p.y - ptr.y);
                    if (dist > ptrDist) continue;
                    ctx.strokeStyle = `rgba(255, 224, 130, ${((1 - dist / ptrDist) * 0.72).toFixed(2)})`;
                    ctx.lineWidth = 1.25;
                    ctx.beginPath();
                    ctx.moveTo(ptr.x, ptr.y);
                    ctx.lineTo(p.x, p.y);
                    ctx.stroke();
                }
                ctx.fillStyle = "#FFE082";
                ctx.beginPath();
                ctx.arc(ptr.x, ptr.y, 3.2, 0, Math.PI * 2);
                ctx.fill();
            }

            for (const p of particles) {
                const age = p.born ? (now - p.born) / 600 : 2;
                const radius = age < 1 ? 1.6 + (1 - age) * 2.2 : 1.6;
                ctx.fillStyle = "#E7ECFF";
                ctx.beginPath();
                ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
                ctx.fill();
            }
        };

        const frame = (now) => {
            rafId = 0;
            if (document.hidden) return;
            const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
            lastTime = now;

            for (const p of particles) {
                if (ptr) {
                    const dx = ptr.x - p.x;
                    const dy = ptr.y - p.y;
                    const dist = Math.hypot(dx, dy);
                    if (dist < ptrDist && dist > 12) {
                        p.vx += (dx / dist) * 26 * dt;
                        p.vy += (dy / dist) * 26 * dt;
                    }
                }
                if (Math.hypot(p.vx, p.vy) > 30) {
                    p.vx *= 1 - 1.5 * dt;
                    p.vy *= 1 - 1.5 * dt;
                }
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                if (p.x < 0 || p.x > width) {
                    p.vx *= -1;
                    p.x = Math.max(0, Math.min(width, p.x));
                }
                if (p.y < 0 || p.y > height) {
                    p.vy *= -1;
                    p.y = Math.max(0, Math.min(height, p.y));
                }
            }

            draw(now);
            rafId = window.requestAnimationFrame(frame);
        };

        const startLoop = () => {
            if (reducedMotion) {
                draw(performance.now());
                return;
            }
            if (!rafId && !document.hidden) {
                lastTime = performance.now();
                rafId = window.requestAnimationFrame(frame);
            }
        };

        const handleResize = () => {
            resize();
            startLoop();
        };

        const handlePointerMove = (e) => {
            ptr = { x: e.clientX, y: e.clientY };
            if (reducedMotion) draw(performance.now());
        };

        const handlePointerLeave = () => {
            ptr = null;
            if (reducedMotion) draw(performance.now());
        };

        const handlePointerDown = (e) => {
            if (e.target.closest("a, button, input, select, textarea, summary, label, .lb-home-panel, [role='dialog']")) {
                return;
            }
            const now = performance.now();
            for (let k = 0; k < 8; k += 1) {
                const angle = (k / 8) * Math.PI * 2 + rand(0, 0.4);
                const speed = rand(60, 125);
                addParticle(e.clientX, e.clientY, Math.cos(angle) * speed, Math.sin(angle) * speed, now);
            }
            if (reducedMotion) draw(now);
        };

        resize();
        startLoop();

        window.addEventListener("resize", handleResize);
        document.addEventListener("visibilitychange", startLoop);
        const supportsHover =
            typeof window.matchMedia === "function" && window.matchMedia("(hover: hover)").matches;
        if (supportsHover) {
            window.addEventListener("pointermove", handlePointerMove);
            document.documentElement.addEventListener("pointerleave", handlePointerLeave);
        }
        window.addEventListener("pointerdown", handlePointerDown);

        return () => {
            if (rafId) window.cancelAnimationFrame(rafId);
            window.removeEventListener("resize", handleResize);
            document.removeEventListener("visibilitychange", startLoop);
            if (supportsHover) {
                window.removeEventListener("pointermove", handlePointerMove);
                document.documentElement.removeEventListener("pointerleave", handlePointerLeave);
            }
            window.removeEventListener("pointerdown", handlePointerDown);
        };
    }, []);

    return <canvas ref={canvasRef} className="lb-home-mesh" aria-hidden="true" />;
}

export default HomeMeshCanvas;
