import * as THREE from 'three';

export interface StageOptions {
    reducedMotion: boolean;
    fov?: number;
    distance?: number;
    /** Moves everything for this frame. `still` means jump straight to the end state. */
    update: (dt: number, still: boolean) => void;
}

/** What a page's scene must offer for useScene to drive it. */
export interface RunnableScene {
    setRunning(on: boolean): void;
    dispose(): void;
}

// The parts every project scene shares: a transparent renderer that fills its
// canvas, one loop that can pause, and cleanup. With reduced motion there is no
// loop, so call invalidate() after any change to draw a single frame.
export function createStage(canvas: HTMLCanvasElement, options: StageOptions) {
    const { reducedMotion, update } = options;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(options.fov ?? 26, 1, 0.1, 60);
    camera.position.z = options.distance ?? 9;

    let running = false;
    let raf = 0;
    let queued = 0;
    let last = 0;

    const frame = (dt: number) => {
        update(dt, reducedMotion);
        renderer.render(scene, camera);
    };
    const loop = (t: number) => {
        raf = requestAnimationFrame(loop);
        const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
        last = t;
        frame(dt);
    };
    const invalidate = () => {
        if (!reducedMotion || queued) return;
        queued = requestAnimationFrame(() => { queued = 0; frame(0); });
    };

    const resize = () => {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (!w || !h) return;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        invalidate();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    return {
        renderer,
        scene,
        camera,
        invalidate,
        /** World size of the view at a distance from the camera. */
        viewSize(distance = camera.position.z) {
            const h = 2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
            return { w: h * camera.aspect, h };
        },
        setRunning(on: boolean) {
            if (on !== running) {
                running = on;
                cancelAnimationFrame(raf);
                if (on && !reducedMotion) { last = performance.now(); raf = requestAnimationFrame(loop); }
            }
            if (on) invalidate();
        },
        /** Frees every mesh, material and texture in the scene, plus any extras. */
        dispose(...extras: { dispose(): void }[]) {
            cancelAnimationFrame(raf);
            cancelAnimationFrame(queued);
            observer.disconnect();
            const seen = new Set<{ dispose(): void }>(extras);
            scene.traverse((o) => {
                const { geometry, material } = o as THREE.Mesh;
                if (geometry) seen.add(geometry);
                for (const m of material ? [material].flat() : []) {
                    seen.add(m);
                    for (const v of Object.values(m)) if (v instanceof THREE.Texture) seen.add(v);
                }
                if (o instanceof THREE.Light) seen.add(o);
            });
            if (scene.environment) seen.add(scene.environment);
            seen.forEach((r) => r.dispose());
            renderer.dispose();
        },
    };
}

export interface Softbox { at: [number, number, number]; size: [number, number]; color?: string; power: number }

// Bakes a dark studio with glowing panels into an environment map, so glossy
// things reflect believable lamps and windows. Panels face the origin.
export function bakeStudio(renderer: THREE.WebGLRenderer, wall: string, panels: Softbox[]) {
    const studio = new THREE.Scene();
    const room = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: wall, side: THREE.BackSide }));
    studio.add(room);
    const plane = new THREE.PlaneGeometry(1, 1);
    const mats = panels.map(({ at, size, color = '#ffffff', power }) => {
        const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide });
        const p = new THREE.Mesh(plane, m);
        p.position.set(...at);
        p.scale.set(size[0], size[1], 1);
        p.lookAt(0, 0, 0);
        studio.add(p);
        return m;
    });
    const pmrem = new THREE.PMREMGenerator(renderer);
    const { texture } = pmrem.fromScene(studio, 0.01);
    pmrem.dispose();
    [room.geometry, room.material, plane, ...mats].forEach((r) => r.dispose());
    return texture;
}

export const damp = (rate: number, dt: number, still: boolean) => (still ? 1 : 1 - Math.exp(-rate * dt));
export const smoothstep = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
