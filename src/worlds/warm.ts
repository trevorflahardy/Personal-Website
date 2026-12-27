import { HalfFloatType, Line, Mesh, PerspectiveCamera, WebGLRenderTarget, type Light, type Object3D, type Scene, type WebGLRenderer } from "three";

// Gets a scene ready to be seen. A graphics card has to compile the shaders and
// receive every model before it can draw them. Left alone, that happens in the
// first frame that shows them, which is just when the visitor starts to move.

/** A layer that only this file draws. */
const LAYER = 9;
/** Bytes of models to send in one frame. */
const STEP = 500_000;

/** Lets the page draw a frame, and waits a while longer if asked. */
export const breath = (wait = 0) =>
    new Promise<void>((done) => {
        // A hidden tab draws no frames, so do not wait for one there.
        if (wait || document.hidden) setTimeout(done, wait);
        else requestAnimationFrame(() => done());
    });

const weigh = (node: Mesh | Line) =>
    Object.values(node.geometry.attributes).reduce((sum, { array }) => sum + (array?.byteLength ?? 0), 0);

export async function warmUp(renderer: WebGLRenderer, scene: Scene, target: WebGLRenderTarget, stopped: () => boolean) {
    const camera = new PerspectiveCamera();
    camera.layers.set(LAYER);
    // Shaders depend on what they draw to, so this must be like the real one.
    const spare = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: target.samples });
    const all: (Mesh | Line)[] = [];
    scene.traverse((node) => {
        if (node instanceof Mesh || node instanceof Line) all.push(node);
        if ((node as Light).isLight) node.layers.enable(LAYER);
    });

    /** Runs `work` with these shown and the renderer set as it is for the town. */
    const show = <T>(nodes: (Mesh | Line)[], work: () => T): T => {
        const hidden = new Set<Object3D>();
        const culled = new Set<Object3D>();
        for (const node of nodes) {
            node.layers.enable(LAYER);
            if (node.frustumCulled) culled.add(node);
            node.frustumCulled = false;
            for (let at: Object3D | null = node; at; at = at.parent) if (!at.visible) hidden.add(at);
        }
        hidden.forEach((node) => (node.visible = true));
        renderer.shadowMap.enabled = true;
        renderer.setRenderTarget(spare);
        const result = work();
        renderer.setRenderTarget(null);
        renderer.shadowMap.enabled = false;
        hidden.forEach((node) => (node.visible = false));
        culled.forEach((node) => (node.frustumCulled = true));
        nodes.forEach((node) => node.layers.disable(LAYER));
        return result;
    };

    await show(all, () => renderer.compileAsync(scene, camera));
    const sent = new Set<unknown>();
    let batch: (Mesh | Line)[] = [];
    let bytes = 0;
    for (const [i, node] of all.entries()) {
        batch.push(node);
        if (!sent.has(node.geometry)) bytes += weigh(node);
        sent.add(node.geometry);
        if (bytes < STEP && i < all.length - 1) continue;
        await breath();
        if (stopped()) break;
        show(batch, () => renderer.render(scene, camera));
        batch = [];
        bytes = 0;
    }
    spare.dispose();
}
