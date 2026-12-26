import { fileURLToPath, URL } from "node:url";
import svgLoader from "vite-svg-loader";

import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";

// A stylesheet in <head> blocks the first paint, boot veil included. In the body
// it only blocks what follows it, and the app's module script still waits for it.
const stylesAfterBootVeil = () => ({
  name: "styles-after-boot-veil",
  transformIndexHtml: {
    order: "post",
    handler(html) {
      const links = html.match(/[ \t]*<link rel="stylesheet"[^>]*>\n?/g) ?? [];
      return links
        .reduce((out, link) => out.replace(link, ""), html)
        .replace('<div id="app">', () => `${links.join("").trim()}\n    <div id="app">`);
    },
  },
});

// https://vitejs.dev/config/
export default defineConfig({
  base: "/",
  plugins: [vue(), tailwindcss(), svgLoader(), stylesAfterBootVeil()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
