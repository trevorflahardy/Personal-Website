// Takes the pictures that hang in the home page's ring of project windows.
// Run it again after a visible change to the top of a project page:
//
//   npm run dev -- --port 5199
//   NODE_PATH=$(npm root -g) node tools/project-windows/capture.mjs [slug ...]
//
// Needs Playwright. Chromium writes the WebP files itself.
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE ?? "http://localhost:5199";
const OUT = new URL("../../public/windows/", import.meta.url);
const ALL = ["baro-rs", "basta", "pickle-pockets", "rootline", "slice-guard", "kew", "regviz", "cnt-study-hub", "docuflow", "chai", "fury"];
const SHAPES = {
    wide: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
    // A whole phone screen, of which the top is kept.
    tall: { viewport: { width: 430, height: 932 }, deviceScaleFactor: 1.4, isMobile: true, hasTouch: true, keep: 772 },
};

const slugs = process.argv.length > 2 ? process.argv.slice(2) : ALL;
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const encoder = await browser.newPage();

for (const slug of slugs) {
    for (const [shape, { keep, ...options }] of Object.entries(SHAPES)) {
        for (const colorScheme of ["light", "dark"]) {
            const context = await browser.newContext({ ...options, colorScheme });
            const page = await context.newPage();
            await page.goto(`${BASE}/p/${slug}?quality=full`, { waitUntil: "domcontentloaded" });
            await page.waitForSelector("#main-content", { timeout: 60_000 });
            await page.waitForTimeout(Number(process.env.SETTLE ?? 9000));
            await page.addStyleTag({ content: ".return-pill { display: none !important }" });
            const png = (await page.screenshot({ timeout: 90_000, clip: { x: 0, y: 0, width: options.viewport.width, height: keep ?? options.viewport.height } })).toString("base64");
            const webp = await encoder.evaluate(async (data) => {
                const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
                const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
                canvas.getContext("2d").drawImage(image, 0, 0);
                return canvas.toDataURL("image/webp", 0.82).split(",")[1];
            }, png);
            await writeFile(new URL(`${slug}-${shape}-${colorScheme}.webp`, OUT), Buffer.from(webp, "base64"));
            await context.close();
        }
    }
    console.log(slug);
}
await browser.close();
