import { portal } from "./portal.js";
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/jobs") return portal(request, env);
    const f = Object.hasOwn(ARBOR_ASSETS, url.pathname)
      ? ARBOR_ASSETS[url.pathname]
      : null;
    if (!f) return new Response("Not found", { status: 404 });
    const binary = f[0] === "application/pdf";
    const headers = {
      "content-type": f[0] + (binary ? "" : "; charset=UTF-8"),
      "cache-control": "no-cache",
      "referrer-policy": "no-referrer",
      "x-content-type-options": "nosniff",
      "content-security-policy":
        "default-src 'self'; base-uri 'none'; object-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; form-action 'self'",
    };
    return new Response(
      request.method === "HEAD"
        ? null
        : binary
          ? Uint8Array.from(atob(f[1]), (c) => c.charCodeAt(0))
          : f[1],
      { headers },
    );
  },
};
