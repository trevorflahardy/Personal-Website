/** The rigate noodle from Basta's icon, drawn along an SVG path the way the app draws it. */

const NS = "http://www.w3.org/2000/svg";

/** Ridges: the same line over itself, thinner each time. */
const LAYERS: [share: number, color: string][] = [
    [1, "edge"], [0.9, "body"], [0.68, "rib"], [0.56, "body"], [0.26, "rib"], [0.13, "shine"],
];
/** An open end, seen a little from the side. */
const MOUTH: [along: number, across: number, color: string][] = [
    [0.2, 0.5, "edge"], [0.17, 0.45, "shine"], [0.115, 0.34, "mouth"],
];

export interface Noodle {
    /** The line it lies on. */
    readonly line: SVGPathElement;
    setPath(d: string, thickness: number): void;
    /** Shows the part between two shares of the length. An end inside the path is an open one. */
    show(tail: number, head: number): void;
}

export function createNoodle(host: SVGGElement): Noodle {
    const strokes = LAYERS.map(([share, color]) => {
        const path = document.createElementNS(NS, "path");
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", `var(--noodle-${color})`);
        host.append(path);
        return { path, share };
    });
    const ends = [0, 1].map(() => {
        const group = document.createElementNS(NS, "g");
        for (const [along, across, color] of MOUTH) {
            const ellipse = document.createElementNS(NS, "ellipse");
            ellipse.setAttribute("rx", String(along));
            ellipse.setAttribute("ry", String(across));
            ellipse.setAttribute("fill", `var(--noodle-${color})`);
            group.append(ellipse);
        }
        host.append(group);
        return group;
    });

    const line = strokes[0]!.path;
    let length = 0;
    let size = 0;

    function placeEnd(group: SVGGElement, share: number) {
        const isOpen = length > 0 && share > 0 && share < 1;
        group.style.display = isOpen ? "" : "none";
        if (!isOpen) return;
        const at = share * length;
        const point = line.getPointAtLength(at);
        const before = line.getPointAtLength(Math.max(at - 2, 0));
        const angle = (Math.atan2(point.y - before.y, point.x - before.x) * 180) / Math.PI;
        group.setAttribute("transform", `translate(${point.x} ${point.y}) rotate(${angle}) scale(${size})`);
    }

    return {
        line,
        setPath(d, thickness) {
            size = thickness;
            for (const { path, share } of strokes) {
                path.setAttribute("d", d);
                path.setAttribute("stroke-width", String(thickness * share));
            }
            length = line.getTotalLength();
        },
        show(tail, head) {
            const from = Math.max(tail, 0) * length;
            const to = Math.min(head, 1) * length;
            host.style.display = to > from ? "" : "none";
            for (const { path } of strokes) {
                path.setAttribute("stroke-dasharray", `${Math.max(to - from, 0)} ${length + 1}`);
                path.setAttribute("stroke-dashoffset", String(-from));
            }
            placeEnd(ends[0]!, tail);
            placeEnd(ends[1]!, head);
        },
    };
}

export const prefersStillness = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
