import { title, feedback, icon, esc, button, total, number } from "./ui.js";
const sum = (arr, k) => arr.reduce((a, x) => a + x[k], 0);
const freq = (arr, group) =>
  arr.reduce((map, t) => {
    let k = group(t);
    map[k] = (map[k] || 0) + 1;
    return map;
  }, {});
const bars = (rows, base, colors = []) =>
  rows
    .map(
      ([name, count], i) =>
        '<div class="barline"><div><span>' +
        esc(name) +
        "</span><strong>" +
        count +
        '</strong></div><div class="track"><i style="width:' +
        (100 * count) / Math.max(1, base) +
        "%;background:" +
        (colors[i] || "#12836a") +
        '"></i></div></div>',
    )
    .join("");
function sentiment(rows, label, tag) {
  const counts = feedback.map((f) => [
    f,
    rows.filter((t) => (t.vote || t.sentiment) === f).length,
  ]);
  return (
    "<section><small>" +
    tag +
    "</small><h3>" +
    label +
    " · " +
    rows.length +
    "</h3>" +
    bars(counts, rows.length, ["#118266", "#9ba7a5", "#d67456"]) +
    "</section>"
  );
}
export function breakdown(stages) {
  const t = total([{ stages }]);
  return (
    '<div class="scroll"><table><thead><tr><th>Stage</th><th>In</th><th>Out</th><th>USD</th></tr></thead><tbody>' +
    stages
      .map(
        (s) =>
          "<tr><td>" +
          esc(s.label) +
          "</td><td>" +
          number(s.input) +
          "</td><td>" +
          number(s.output) +
          "</td><td>$" +
          s.cost.toFixed(2) +
          "</td></tr>",
      )
      .join("") +
    "<tr><th>Total</th><th>" +
    number(t.input) +
    "</th><th>" +
    number(t.output) +
    "</th><th>$" +
    t.cost.toFixed(2) +
    '</th></tr></tbody></table></div><p class="sub">Local word tokens count input and output at each processing stage. No paid model is called. Infrastructure and external portal costs are excluded.</p>'
  );
}
export function fold(rows) {
  const stages = rows.flatMap((t) => t.stages);
  return [...new Set(stages.map((s) => s.label))].map((label) => {
    let group = stages.filter((s) => s.label === label);
    return { label, ...total([{ stages: group }]) };
  });
}
export function insights(chats, filter) {
  let list = chats.filter(
      (c) => c.turns.length && (!filter || c.id === filter),
    ),
    rows = list.flatMap((c) => c.turns);
  const t = total(rows),
    hum = rows.filter((m) => m.vote),
    ai = rows.filter((m) => !m.vote);
  const kpi = (k, v, h) =>
    "<article><small>" +
    k +
    "</small><b>" +
    v +
    "</b><span>" +
    h +
    "</span></article>";
  const pct = (n, d) => (d ? Math.round((100 * n) / d) + "%" : "—");
  const types = Object.entries(freq(rows, (m) => m.kind)).sort(
    (a, b) => b[1] - a[1],
  );
  return (
    '<div class="report"><div class="reporttop"><div><small>THIS BROWSER</small><h1>Conversation analytics</h1></div>' +
    button("back", "Return to chat", "MessageCircle", "outline", true) +
    '</div><label class="scope">Conversation<select id="filter"><option value="">All conversations</option>' +
    chats
      .filter((c) => c.turns.length)
      .map(
        (c) =>
          '<option value="' +
          c.id +
          '" ' +
          (filter === c.id ? "selected" : "") +
          ">" +
          esc(title(c)) +
          "</option>",
      )
      .join("") +
    "</select></label>" +
    (!rows.length
      ? '<div class="empty">' +
        icon("ChartNoAxesColumn", 42) +
        "<h2>No messages yet</h2><p>Ask a question to start measuring topics, sentiment and usage.</p>" +
        button("back", "Start chatting", "MessageCircle", "green", true) +
        "</div>"
      : '<div class="metrics">' +
        kpi("Questions", rows.length, list.length + " conversations") +
        kpi(
          "Satisfaction",
          pct(hum.filter((x) => x.vote === "Happy").length, hum.length),
          hum.length + " explicit ratings",
        ) +
        kpi(
          "Stage tokens",
          number(t.input + t.output),
          number(t.input) + " in · " + number(t.output) + " out",
        ) +
        kpi("Model cost", "$" + t.cost.toFixed(2), "Local inference · USD") +
        "</div>" +
        '<div class="panels"><section><small>INTENTS</small><h3>Question types</h3>' +
        bars(types, rows.length) +
        "</section>" +
        sentiment(hum, "User feedback", "HUMAN PROVIDED") +
        sentiment(ai, "Inferred tone", "AI EVALUATED") +
        "</div>" +
        '<p class="sub">Satisfaction is the share of Happy ratings. Unrated answers use a local text classifier with conversation context. A human rating replaces its estimate. Neutral also covers uncertain signals.</p>' +
        '<section><h3>Conversations</h3><div class="scroll"><table><thead><tr><th>Chat</th><th>Turns</th><th>Human</th><th>AI</th><th>Tokens</th><th>USD</th></tr></thead><tbody>' +
        list
          .map((c) => {
            const z = total(c.turns),
              h = c.turns.filter((m) => m.vote).length;
            return (
              '<tr><td><button class="text" data-do="focus:' +
              c.id +
              '">' +
              esc(title(c)) +
              "</button></td><td>" +
              c.turns.length +
              "</td><td>" +
              h +
              "</td><td>" +
              (c.turns.length - h) +
              "</td><td>" +
              number(z.input + z.output) +
              "</td><td>$" +
              z.cost.toFixed(2) +
              "</td></tr>"
            );
          })
          .join("") +
        "</tbody></table></div></section><section><h3>Usage by stage</h3>" +
        breakdown(fold(rows)) +
        "</section>" +
        "<section><h3>Response details</h3>" +
        rows
          .map(
            (m) =>
              "<details><summary>" +
              esc(m.q.slice(0, 100)) +
              "</summary><p>" +
              esc(m.kind) +
              " · " +
              (m.vote ? "Human provided" : "AI evaluated") +
              " · " +
              esc(m.vote || m.sentiment) +
              " · " +
              m.ms +
              " ms</p>" +
              breakdown(m.stages) +
              "</details>",
          )
          .join("") +
        "</section>") +
    "</div>"
  );
}
