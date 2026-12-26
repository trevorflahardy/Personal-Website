import type { Mood } from './baro-content';

export const FACE_SIZE = 466;

interface Look {
    lid: number; // 0 open, 1 shut
    droop: number; // outer corners fall
    squash: number; // vertical eye scale
    pupil: number; // pupil radius
    shiver: number;
    sweat: number;
    glow: number; // overall brightness
    r: number;
    g: number;
    b: number;
}

const looks: Record<Mood, Look> = {
    calm: { lid: 0, droop: 0, squash: 1, pupil: 31, shiver: 0, sweat: 0, glow: 1, r: 255, g: 250, b: 238 },
    cold: { lid: 0.16, droop: 0.1, squash: 0.86, pupil: 22, shiver: 1, sweat: 0, glow: 1, r: 137, g: 200, b: 255 },
    hot: { lid: 0.34, droop: 0.55, squash: 0.94, pupil: 27, shiver: 0, sweat: 1, glow: 1, r: 255, g: 172, b: 140 },
    stuffy: { lid: 0.55, droop: 0.28, squash: 0.95, pupil: 30, shiver: 0, sweat: 0, glow: 0.88, r: 240, g: 232, b: 190 },
    dark: { lid: 1, droop: 0, squash: 0.9, pupil: 36, shiver: 0, sweat: 0, glow: 0.5, r: 196, g: 210, b: 255 },
};

const EYE_W = 116;
const EYE_H = 164;
const EYE_X = 84;

// Draws two eyes and nothing else. All state is numeric so that moods blend.
export function createFace() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = FACE_SIZE;
    const ctx = canvas.getContext('2d')!;

    const now: Look = { ...looks.calm };
    let mood: Mood = 'calm';
    let time = 0;
    let nextBlink = 2.2;
    let blinkAt = -1;
    let dizzyUntil = 0;
    let awakeUntil = 0;
    let gazeX = 0;
    let gazeY = 0;

    const eye = (side: -1 | 1, lid: number, dizzy: number) => {
        const h = EYE_H * now.squash;
        const shake = now.shiver * Math.sin(time * 46 + side) * 3.4;
        ctx.save();
        ctx.translate(FACE_SIZE / 2 + side * EYE_X + shake + gazeX * 12, FACE_SIZE / 2 + gazeY * 10);

        const rgb = `rgb(${now.r * now.glow},${now.g * now.glow},${now.b * now.glow})`;

        if (lid > 0.9) {
            // Asleep or mid-blink: one soft curved line.
            const breathe = Math.sin(time * 1.4) * 3;
            ctx.strokeStyle = rgb;
            ctx.lineWidth = 13;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.ellipse(0, 6 + breathe, EYE_W * 0.42, 24, 0, Math.PI * 0.12, Math.PI * 0.88);
            ctx.stroke();
            ctx.restore();
            return;
        }

        // Everything below the upper lid. The lid is tilted so that the outer
        // corner falls when it droops.
        const edge = -h / 2 + h * lid;
        const tilt = now.droop * 44;
        ctx.beginPath();
        ctx.moveTo(EYE_W, h);
        ctx.lineTo(-EYE_W, h);
        ctx.lineTo(-EYE_W, edge + (side < 0 ? tilt : -tilt * 0.3));
        ctx.lineTo(EYE_W, edge + (side > 0 ? tilt : -tilt * 0.3));
        ctx.clip();
        ctx.beginPath();
        ctx.roundRect(-EYE_W / 2, -h / 2, EYE_W, h, 56);
        ctx.clip();
        ctx.fillStyle = rgb;
        ctx.fillRect(-EYE_W / 2, -h / 2, EYE_W, h);

        if (dizzy > 0) {
            ctx.strokeStyle = '#101418';
            ctx.lineWidth = 9;
            ctx.lineCap = 'round';
            ctx.beginPath();
            for (let a = 0; a < Math.PI * 5; a += 0.16) {
                const r = 3 + a * 3.1;
                const t = a + time * 7 * side;
                ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r);
            }
            ctx.stroke();
        } else {
            const px = gazeX * 24;
            const py = gazeY * 36 + lid * 24;
            ctx.fillStyle = '#101418';
            ctx.beginPath();
            ctx.arc(px, py, now.pupil, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(px + 10, py - 12, now.pupil * 0.27, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    };

    let drawn = '';

    /** Returns false when nothing changed, so the caller can skip the upload. */
    const draw = (dt: number, lookX: number, lookY: number, still = false) => {
        time += dt;
        const k = still ? 1 : 1 - Math.exp(-5 * dt);
        const target = looks[mood];
        for (const key of Object.keys(now) as (keyof Look)[]) {
            now[key] += (target[key] - now[key]) * k;
        }
        const g = still ? 1 : 1 - Math.exp(-9 * dt);
        gazeX += (lookX - gazeX) * g;
        gazeY += (lookY - gazeY) * g;

        let lid = now.lid;
        if (time < awakeUntil) lid = Math.min(lid, 0.3);
        if (!still) {
            if (time > nextBlink) {
                blinkAt = time;
                nextBlink = time + 2.4 + Math.random() * 3.4;
            }
            const b = (time - blinkAt) / 0.2;
            if (b >= 0 && b < 1) lid = Math.max(lid, Math.sin(b * Math.PI));
        }

        const moving = now.shiver > 0.02 || now.sweat > 0.05 || lid > 0.9 || time < dizzyUntil;
        const state = [...Object.values(now), gazeX * 3, gazeY * 3, lid].map((v) => v.toFixed(2)).join();
        if (!moving && state === drawn) return false;
        drawn = moving ? '' : state;

        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, FACE_SIZE, FACE_SIZE);
        const dizzy = Math.max(0, dizzyUntil - time);
        eye(-1, dizzy ? 0.05 : lid, dizzy);
        eye(1, dizzy ? 0.05 : lid, dizzy);

        if (now.sweat > 0.05) {
            const fall = still ? 0.35 : (time * 0.42) % 1;
            ctx.globalAlpha = now.sweat * Math.sin(Math.min(1, fall * 1.15) * Math.PI);
            ctx.fillStyle = '#8fd3ff';
            ctx.beginPath();
            const x = 388;
            const y = 128 + fall * 96;
            ctx.moveTo(x, y - 25);
            ctx.quadraticCurveTo(x + 17, y + 2, x, y + 13);
            ctx.quadraticCurveTo(x - 17, y + 2, x, y - 25);
            ctx.fill();
            ctx.globalAlpha = 1;
        }
        return true;
    };

    return {
        canvas,
        draw,
        setMood(next: Mood) { mood = next; awakeUntil = 0; },
        poke() {
            blinkAt = time;
            if (mood === 'dark') awakeUntil = time + 2.6;
        },
        shake() { dizzyUntil = time + 2.4; },
    };
}
