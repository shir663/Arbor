import assert from "node:assert/strict";
import worker from "../dist/server/index.js";
for (const route of [
  "/",
  "/app.js",
  "/pdf.js",
  "/pdf.worker.js",
  "/sample.pdf",
  "/mark.svg",
  "/paper.svg",
  "/style.css",
]) {
  const r = await worker.fetch(
    new Request("https://arbor.invalid" + route),
    {},
  );
  assert.equal(r.status, 200);
  const data = new Uint8Array(await r.arrayBuffer());
  assert.ok(data.length > 80);
}
const res = await worker.fetch(
  new Request("https://arbor.invalid/api/jobs", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  }),
  {},
);
assert.deepEqual(await res.json(), { live: false });
console.log("All assets and no-secret fallback passed");
