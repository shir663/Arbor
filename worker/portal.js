import { skillsIn } from "../core/jobs.js";
// MCP Streamable HTTP. The user never chooses a tool name or a server.
const tools = ["search_jobs_by_keyword", "search_jobs_by_resume"];
const clipped = (s, n) =>
  String(s || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, n);
function safeLink(v) {
  try {
    const url = new URL(v);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.pathname.includes("/mcp/")
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}
export function parseJobs(result) {
  const rows = [],
    seen = new Set();
  function read(o, depth = 0) {
    if (!o || depth > 7 || rows.length > 60) return;
    if (Array.isArray(o)) {
      for (const x of o) read(x, depth + 1);
      return;
    }
    if (typeof o === "string") {
      try {
        const data = JSON.parse(o);
        if (typeof data !== "string") return read(data, depth + 1);
      } catch {}
      const chunks = o.split(
        /\n(?=(?:\s*\d+[.)]\s*|\s*[-*]*\s*(?:job )?title\s*:|#{1,4} ))/i,
      );
      for (const chunk of chunks) {
        const url = chunk.match(/https:\/\/[^\s)>\]"']+/)?.[0];
        const title =
          chunk.match(/\[([^\]]+)\]\(https:/)?.[1] ||
          chunk
            .trim()
            .split("\n")[0]
            .replace(/^[\s#*\d.\-)]*(?:job title:|title:)?\s*/i, "")
            .replaceAll("*", "");
        if (url && title && !title.startsWith("http"))
          read(
            {
              title,
              url,
              description: chunk,
              company: chunk.match(/company\s*:\s*([^\n|]+)/i)?.[1],
              location: chunk.match(/location\s*:\s*([^\n|]+)/i)?.[1],
            },
            depth + 1,
          );
      }
      return;
    }
    if (typeof o !== "object") return;
    const title = clipped(
      o.title || o.job_title || o.jobTitle || o.role || o.position,
      120,
    );
    const url = safeLink(
      o.job_link ||
        o.jobLink ||
        o.job_url ||
        o.jobUrl ||
        o.url ||
        o.link ||
        o.apply_url ||
        o.applyUrl ||
        o.application_link,
    );
    if (title && url && !seen.has(url)) {
      seen.add(url);
      rows.push({
        title,
        company: clipped(
          o.company?.name ||
            o.company ||
            o.company_name ||
            o.companyName ||
            "Alumnx listing",
          90,
        ),
        location: clipped(o.location || o.city, 70),
        url,
        skills: skillsIn(
          [
            title,
            o.skills,
            o.requiredSkills,
            o.description,
            o.job_description,
          ].join(" "),
        ).slice(0, 14),
      });
      return;
    }
    for (const k of [
      "jobs",
      "results",
      "data",
      "matches",
      "content",
      "text",
      "structuredContent",
      "recommendations",
      "items",
    ])
      if (o[k]) read(o[k], depth + 1);
  }
  read(result);
  return rows;
}
async function decode(res) {
  if (!res.ok || !res.body) throw Error("portal");
  const reader = res.body.getReader(),
    d = new TextDecoder();
  let body = "",
    size = 0;
  const streaming = res.headers
    .get("content-type")
    ?.includes("text/event-stream");
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if ((size += value.byteLength) > 1500000) throw Error("limit");
      body += d.decode(value, { stream: true });
      if (streaming) {
        const chunks = body.split(/\r?\n\r?\n/);
        body = chunks.pop();
        for (const s of chunks) {
          const data = s
            .split(/\r?\n/)
            .filter((l) => l.startsWith("data:"))
            .map((l) => l.slice(5))
            .join("\n");
          if (data) {
            const item = JSON.parse(data);
            if (item.id != null) return item;
          }
        }
      }
    }
    return JSON.parse(body + d.decode());
  } finally {
    await reader.cancel().catch(() => {});
  }
}
export async function requestJobs(
  endpoint,
  { query = "", summary = "" },
  send = fetch,
) {
  const url = new URL(endpoint);
  if (
    url.origin !== "https://api.alumnx.com" ||
    !/^\/mcp\/[^/]+\/?$/.test(url.pathname) ||
    url.username ||
    url.password
  )
    throw Error("config");
  let id = 0;
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };
  const signal = AbortSignal.timeout(9500);
  async function rpc(method, params, notify = false) {
    const res = await send(url.href, {
      method: "POST",
      redirect: "error",
      signal,
      headers: { ...headers },
      body: JSON.stringify({
        jsonrpc: "2.0",
        ...(!notify ? { id: ++id } : {}),
        method,
        params,
      }),
    });
    if (res.headers.get("mcp-session-id"))
      headers["Mcp-Session-Id"] = res.headers.get("mcp-session-id");
    if (notify) {
      if (!res.ok) throw Error("handshake");
      await res.body?.cancel();
      return;
    }
    const data = await decode(res);
    if (data.error || data.result?.isError || data.id !== id)
      throw Error("search");
    return data.result;
  }
  const init = await rpc("initialize", {
    protocolVersion: "2025-03-26",
    capabilities: {},
    clientInfo: { name: "arbor", version: "1.0.0" },
  });
  headers["MCP-Protocol-Version"] = init.protocolVersion;
  await rpc("notifications/initialized", {}, true);
  const listing = await rpc("tools/list", {});
  const choice = summary ? tools[1] : tools[0];
  const spec = listing.tools.find((x) => x.name === choice);
  if (!spec) throw Error("schema");
  const schema = spec.inputSchema || {},
    props = schema.properties || {};
  const field =
    Object.keys(props).find(
      (k) =>
        (summary ? /resume|^cv|^text/i : /keyword|query|search|title/i).test(
          k,
        ) && props[k].type === "string",
    ) || schema.required?.find((k) => props[k]?.type === "string");
  if (!field) throw Error("schema");
  const args = { [field]: summary || query || "AI Engineer" };
  for (const key of schema.required || [])
    if (key !== field) {
      if (props[key]?.default !== undefined) args[key] = props[key].default;
      else if (key === "limit") args[key] = 15;
      else if (key === "page") args[key] = 1;
      else throw Error("unsupported");
    }
  const result = await rpc("tools/call", { name: choice, arguments: args });
  const jobs = parseJobs(result);
  if (
    !jobs.length &&
    !/(?:no (?:matching |relevant )?(?:jobs|results|matches)|"jobs":\[\]|"results":\[\]|"text":"\[\]")/i.test(
      JSON.stringify(result),
    )
  )
    throw Error("shape");
  return jobs;
}
const budgets = new Map();
export async function portal(req, env) {
  const reply = (body, status = 200) =>
    Response.json(body, { status, headers: { "cache-control": "no-store" } });
  if (
    req.method !== "POST" ||
    req.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    return reply({}, 405);
  if (
    req.headers.get("origin") &&
    req.headers.get("origin") !== new URL(req.url).origin
  )
    return reply({}, 403);
  if (!env.ALUMNX_MCP_URL) return reply({ live: false });
  const ip = req.headers.get("cf-connecting-ip") || "local",
    now = Date.now();
  if (budgets.size > 2000) budgets.clear();
  let ticks = (budgets.get(ip) || []).filter((x) => x > now - 60000);
  if (ticks.length >= 12) return reply({}, 429);
  budgets.set(ip, [...ticks, now]);
  try {
    if (Number(req.headers.get("content-length")) > 4000) return reply({}, 413);
    const raw = await req.text();
    if (raw.length > 2000) return reply({}, 413);
    const { query = "", summary = "" } = JSON.parse(raw);
    if (
      typeof query !== "string" ||
      query.length > 85 ||
      typeof summary !== "string" ||
      summary.length > 1150 ||
      /@|https?:|(?:\d[ -]*){8}/i.test(query + " " + summary)
    )
      return reply({}, 400);
    const jobs = await requestJobs(env.ALUMNX_MCP_URL, { query, summary });
    return reply({ live: true, jobs });
  } catch {
    return reply({ live: false, error: "MCP unavailable" });
  }
}
