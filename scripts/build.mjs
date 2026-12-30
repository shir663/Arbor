import { build } from "esbuild";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
const read = (p) => readFileSync(p, "utf8");
const pack = async (entry, platform) =>
  (
    await build({
      entryPoints: [entry],
      bundle: true,
      write: false,
      format: "esm",
      minify: true,
      platform,
      external: ["/pdf.js"],
      legalComments: "inline",
    })
  ).outputFiles[0].text;
const files = {
  "/": ["text/html", read("client/index.html")],
  "/style.css": ["text/css", read("client/style.css")],
  "/paper.svg": ["image/svg+xml", read("client/paper.svg")],
  "/mark.svg": ["image/svg+xml", read("client/mark.svg")],
  "/app.js": ["text/javascript", await pack("client/app.js", "browser")],
  "/pdf.js": [
    "text/javascript",
    read("node_modules/pdfjs-dist/build/pdf.min.mjs"),
  ],
  "/pdf.worker.js": [
    "text/javascript",
    read("node_modules/pdfjs-dist/build/pdf.worker.min.mjs"),
  ],
  "/sample.pdf": [
    "application/pdf",
    readFileSync("examples/sample.pdf").toString("base64"),
  ],
};
const bundled = await pack("worker/index.js", "neutral");
mkdirSync("dist/server", { recursive: true });
writeFileSync(
  "dist/server/index.js",
  "const ARBOR_ASSETS=" + JSON.stringify(files) + ";\n" + bundled,
);
console.log(
  "Bundled",
  Object.keys(files).length,
  "assets into one isolated module",
);
