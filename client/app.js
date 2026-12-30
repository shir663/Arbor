import {
  icon,
  esc,
  logo,
  button,
  time,
  feedback,
  total,
  usage,
  title,
  privacy,
} from "./ui.js";
import { answer, mood, stage } from "../core/agent.js";
import { source } from "../core/knowledge.js";
import { profile, search, looksJob } from "../core/jobs.js";
import { readResume } from "./files.js";
import { insights, breakdown, fold } from "./insights.js";
const $ = (s) => document.getElementById(s);
const app = $("app"),
  dialog = $("sheet"),
  key = "arbor.chat.v1";
const fresh = () => ({ id: crypto.randomUUID(), turns: [], date: Date.now() });
let state;
try {
  state = JSON.parse(localStorage.getItem(key));
} catch {}
let chats = state?.chats?.length ? state.chats : [fresh()];
let chat = chats.find((c) => c.id === state?.current) || chats[0];
let busy = false,
  drawer = false,
  screen = "chat",
  filter = "",
  timer,
  pending = "",
  draft = "",
  searchText = "";
function note(s) {
  $("notice").textContent = s;
  $("notice").className = "show";
  clearTimeout(timer);
  timer = setTimeout(() => ($("notice").className = ""), 4400);
}
function store() {
  try {
    localStorage.setItem(key, JSON.stringify({ chats, current: chat.id }));
  } catch {
    note("Local storage is unavailable. Export this chat before leaving.");
  }
}
function modal(name, html) {
  dialog.innerHTML =
    '<div class="modalhead"><h2>' +
    esc(name) +
    "</h2>" +
    button("close", "Close", "X") +
    "</div>" +
    html;
  if (!dialog.open) dialog.showModal();
}
function history() {
  return (
    chats
      .filter(
        (c) =>
          !searchText ||
          c.turns.some((m) =>
            (m.q + " " + m.text).toLowerCase().includes(searchText),
          ),
      )
      .map(
        (c) =>
          '<button data-do="open:' +
          c.id +
          '" class="thread ' +
          (chat === c && screen === "chat" ? "selected" : "") +
          '"><span class="threadIcon">' +
          icon(
            c.turns.at(-1)?.kind === "Jobs"
              ? "BriefcaseBusiness"
              : "MessageCircle",
            19,
          ) +
          '</span><span class="threadtext"><strong>' +
          esc(title(c)) +
          "</strong><span>" +
          esc(c.turns.at(-1)?.text || "Ask about Alumnx AI Labs") +
          "</span></span><small>" +
          time(c.date) +
          "</small></button>",
      )
      .join("") || '<p class="sub">No matching conversations</p>'
  );
}
function side() {
  return (
    '<aside><div class="brand">' +
    logo +
    "<div><b>Arbor</b><small>Alumnx AI Labs</small></div>" +
    button("info", "About Arbor", "CircleHelp") +
    "</div>" +
    button("new", "New chat", "MessageSquarePlus", "green new", true) +
    '<div class="find">' +
    icon("Search", 17) +
    '<input id="find" placeholder="Search conversations" aria-label="Search conversations" value="' +
    esc(searchText) +
    '"></div><div class="label">CHATS <span>' +
    chats.length +
    '</span></div><div class="threads" id="threads">' +
    history() +
    '</div><div class="tools">' +
    button("saved", "Saved jobs", "Bookmark", "nav", true) +
    button(
      "analytics",
      "Analytics",
      "ChartNoAxesColumn",
      "nav " + (screen === "report" ? "active" : ""),
      true,
    ) +
    button("privacy", "Privacy & data", "ShieldCheck", "nav", true) +
    "</div></aside>"
  );
}
function welcome() {
  const entry = (symbol, label, hint, action) =>
    '<button class="option" data-do="' +
    action +
    '"><i>' +
    icon(symbol, 22) +
    "</i><span><b>" +
    label +
    "</b><small>" +
    hint +
    "</small></span>" +
    icon("ChevronRight", 18) +
    "</button>";
  return (
    '<div class="today">Today</div><div class="bubble welcome"><div class="hello">' +
    icon("Sparkles", 17) +
    ' Arbor</div><h2>Hi, I’m Arbor.</h2><p>I can help you explore Alumnx AI Labs, compare programs and find jobs that fit your skills.</p><div class="choices">' +
    entry(
      "GraduationCap",
      "Compare programs",
      "See fees, schedules and placement support",
      "ask:Compare the Accelerator plans",
    ) +
    entry(
      "FileUp",
      "Match my résumé",
      "Find roles using a PDF or Word document",
      "attach",
    ) +
    entry(
      "BriefcaseBusiness",
      "Explore jobs",
      "Search Alumnx by role or skill",
      "jobform",
    ) +
    '</div><span class="stamp">' +
    time(chat.date) +
    "</span></div>"
  );
}
function chips(list) {
  return (
    '<div class="chips">' +
    list.map((x) => "<span>" + esc(x) + "</span>").join("") +
    "</div>"
  );
}
const validLink = (v) => {
  try {
    return new URL(v).protocol === "https:";
  } catch {
    return false;
  }
};
function listing(j) {
  if (!validLink(j.url)) return "";
  const saved = chats.some((c) =>
    c.turns.some((m) => m.jobs?.some((x) => x.url === j.url && x.saved)),
  );
  return (
    '<div class="job"><div class="jobhead"><strong>' +
    esc(j.title) +
    "</strong>" +
    button(
      "save:" + encodeURIComponent(j.url),
      saved ? "Remove bookmark" : "Save job",
      saved ? "BookmarkCheck" : "Bookmark",
    ) +
    '</div><div class="sub">' +
    esc([j.company, j.location].filter(Boolean).join(" · ")) +
    "</div>" +
    (j.matches?.length
      ? '<div class="fit">Matched ' +
        j.matches.length +
        " of " +
        j.skills.length +
        " listed skills</div>" +
        chips(j.matches)
      : chips(j.skills)) +
    (j.gaps?.length && j.matches?.length
      ? '<div class="sub">Review · ' + esc(j.gaps.join(", ")) + "</div>"
      : "") +
    (j.warning ? "<p>" + esc(j.warning) + "</p>" : "") +
    '<a href="' +
    esc(j.url) +
    '" target="_blank" rel="noopener noreferrer">View on job board ' +
    icon("ArrowUpRight", 15) +
    "</a></div>"
  );
}
function resumeCard(p) {
  return (
    '<div class="profile"><strong>' +
    icon("FileText", 17) +
    " Résumé summary</strong><p>" +
    esc(
      [
        p.title || "Role not stated",
        p.degree.join(" · ") || "Degree not detected",
        p.years == null ? "Experience not explicit" : p.years + " years",
      ].join(" · "),
    ) +
    "</p>" +
    chips(p.skills) +
    (p.dates?.length
      ? "<small>Date ranges · " + esc(p.dates.join(", ")) + "</small>"
      : "") +
    "</div>"
  );
}
function turn(m, i) {
  return (
    '<div class="out bubble">' +
    esc(m.q) +
    '<span class="stamp">' +
    time(m.date) +
    icon("CheckCheck", 16) +
    '</span></div><div class="bubble reply"><div class="hello">Arbor</div>' +
    (m.profile ? resumeCard(m.profile) : "") +
    '<div class="bodycopy">' +
    esc(m.text) +
    "</div>" +
    (m.evidence?.length
      ? '<a class="cite" href="' +
        source +
        '" rel="noreferrer" target="_blank">' +
        icon("BookOpen", 15) +
        " " +
        esc(
          m.evidence.map((x) => "§" + x.section + " · " + x.title).join(" / "),
        ) +
        icon("ArrowUpRight", 14) +
        "</a>"
      : "") +
    (m.mode
      ? '<div class="dataflag">' +
        icon("Database", 15) +
        (m.mode === "live"
          ? "Live Alumnx MCP"
          : "Public snapshot · 31 Dec 2026 · " + esc(m.reason)) +
        "</div>" +
        m.jobs.map(listing).join("") +
        '<a class="cite" target="_blank" rel="noreferrer" href="https://alumnx.com/jobs">All Alumnx jobs ' +
        icon("ArrowUpRight", 14) +
        "</a>"
      : "") +
    "<footer>" +
    feedback
      .map((f, j) =>
        button(
          "vote:" + i + ":" + j,
          f,
          ["Smile", "Meh", "Frown"][j],
          "vote " + (m.vote === f ? "voted" : ""),
        ),
      )
      .join("") +
    '<button class="meter" data-do="usage:' +
    i +
    '">' +
    usage(total([m])) +
    " · $0.00</button><small>" +
    time(m.date) +
    "</small></footer></div>"
  );
}
function chatView() {
  const t = total(chat.turns),
    topic = chat.turns.at(-1)?.topic;
  const prompts =
    topic === "jobs"
      ? ["Find Python jobs", "Find FDE roles"]
      : topic === "founder"
        ? ["His background", "Show alumni stories"]
        : topic === "plans"
          ? [
              "When does it start?",
              "Is a job guaranteed?",
              "What will I build?",
            ]
          : ["Who founded Alumnx?", "Course fees", "FDE Talent Hunt"];
  return (
    '<div class="chat"><header>' +
    button("menu", "Chats", "Menu", "bare mobile") +
    '<div class="avatar">' +
    logo +
    '</div><div class="presence"><b>Arbor</b><small>Alumnx AI Labs guide</small></div><div class="actions">' +
    button(
      "allusage",
      usage(t) + " · $0.00",
      "Activity",
      "outline topmeter",
      true,
    ) +
    button("analytics", "Analytics", "ChartNoAxesColumn", "bare") +
    button("options", "Chat options", "EllipsisVertical") +
    '</div></header><div id="messages" role="log" aria-live="polite"><div class="timeline">' +
    (chat.turns.length
      ? '<div class="today">' +
        new Date(chat.turns[0].date).toLocaleDateString([], {
          day: "numeric",
          month: "short",
          year: "numeric",
        }) +
        "</div>" +
        chat.turns.map(turn).join("")
      : welcome()) +
    (busy
      ? '<div class="out bubble">' +
        esc(pending) +
        '</div><div class="bubble typing">Working on it <i></i><i></i><i></i></div>'
      : "") +
    '</div></div><div class="bottom"><div class="quick">' +
    prompts.map((q) => button("ask:" + q, q, null, "chip", true)).join("") +
    '</div><form id="composer">' +
    button("attach", "Attach a résumé", "Paperclip") +
    '<textarea id="message" aria-label="Message" placeholder="Type a message" maxlength="800" rows="1">' +
    esc(draft) +
    '</textarea><button type="submit" class="send" aria-label="Send message" ' +
    (busy ? "disabled" : "") +
    ">" +
    icon("SendHorizontal", 21) +
    "</button></form></div></div>"
  );
}
function render(scroll = true) {
  const before = $("messages")?.scrollTop;
  app.className = drawer ? "drawer" : "";
  app.innerHTML =
    side() +
    '<button aria-label="Close chats" data-do="dismiss" class="veil"></button>' +
    (screen === "report" ? insights(chats, filter) : chatView());
  if ($("messages")) {
    const log = $("messages"),
      last = log.querySelector(".reply:last-child");
    log.scrollTop = scroll ? log.scrollHeight : before || 0;
    if (scroll && last && last.clientHeight > log.clientHeight - 75) {
      const y =
        last.getBoundingClientRect().top - log.getBoundingClientRect().top;
      log.scrollTop += y - 76;
    }
  }
}
async function run(q, p = null, raw = "", useProfile = true) {
  if (busy || !q.trim()) return;
  const start = performance.now(),
    prev = chat.turns.at(-1),
    lastP = useProfile ? chat.turns.findLast((m) => m.profile)?.profile : null;
  busy = true;
  drawer = false;
  screen = "chat";
  pending = q;
  draft = "";
  dialog.close();
  render();
  try {
    const isJob =
      !!p ||
      looksJob(q) ||
      (prev?.kind === "Jobs" &&
        /^(?:only |in |show |what about |any )?(?:Bengaluru|Hyderabad|India|Python|Delhi|Dubai|Noida|SQL|internships?|Bangalore|AI Engineer|FDE)\??$/i.test(
          q,
        ));
    const result = isJob
      ? await search(p ? "" : q, p || lastP)
      : answer(q, prev?.topic);
    if (p)
      result.stages.unshift(stage("Extract locally", raw, JSON.stringify(p)));
    result.stages.unshift(
      stage("Route", q + " " + (prev?.topic || ""), result.kind),
    );
    const sentiment = mood(q, prev?.q);
    result.stages.push(
      stage("Sentiment", q + " " + (prev?.q || ""), sentiment),
    );
    if (prev && !prev.vote && sentiment !== "Neutral" && q.length < 100) {
      prev.sentiment = sentiment;
    }
    chat.turns.push({
      ...result,
      q,
      profile: p,
      date: Date.now(),
      sentiment,
      ms: Math.round(performance.now() - start),
    });
    chat.date = Date.now();
    chats = [chat, ...chats.filter((c) => c !== chat)];
    store();
  } catch {
    note("Could not complete that request. Please try again.");
  } finally {
    busy = false;
    render();
    if (innerWidth > 700) $("message")?.focus();
  }
}
function attach() {
  modal(
    "Match my résumé",
    '<p>Choose a text-based PDF or Word DOCX, up to 5 MB. Only use your own résumé or a fictional example.</p><div class="privacy">' +
      icon("ShieldCheck") +
      "<span>" +
      esc(privacy) +
      "</span></div>" +
      button("upload", "Choose PDF or DOCX", "FileUp", "green wide", true) +
      button(
        "sample",
        "Try a fictional résumé",
        "FileText",
        "outline wide",
        true,
      ),
  );
}
async function analyze(file) {
  if (!file || busy) return;
  busy = true;
  modal(
    "Reading on this device",
    "<p>Extracting qualifications and skills…</p>",
  );
  try {
    let raw = await readResume(file),
      p = profile(raw);
    if (!p.skills.length && !p.title) {
      modal(
        "No matching skills detected",
        "<p>Try a text-based file with a skills section or search for a specific role.</p>" +
          button("jobform", "Search jobs", "Search", "green", true),
      );
      return;
    }
    busy = false;
    await run("Match my résumé to jobs", p, raw);
  } catch (e) {
    modal(
      "Couldn’t read this file",
      "<p>" +
        esc(e.message.slice(0, 130)) +
        "</p>" +
        button("attach", "Try another file", "FileUp", "green", true),
    );
  } finally {
    busy = false;
    $("resume").value = "";
  }
}
function chooseJob() {
  modal(
    "Search Alumnx jobs",
    '<form id="jobform"><p>Enter a job title, skill or location. If live access is unavailable, Arbor will search a dated snapshot of public Alumnx listings.</p><input id="query" placeholder="e.g. AI Engineer" maxlength="75" required><button class="green wide">Search jobs</button></form>',
  );
  $("query").focus();
}
function saveFile() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(chat, null, 2)], { type: "application/json" }),
  );
  a.download = "arbor-conversation.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
document.addEventListener("click", async (e) => {
  const el = e.target.closest("[data-do]");
  if (!el) return;
  e.preventDefault();
  const [action, arg, extra] = el.dataset.do.split(":");
  if (action === "close") return dialog.close();
  if (busy) return;
  if (action === "ask") return run(arg);
  if (action === "attach") return attach();
  if (action === "upload") return $("resume").click();
  if (action === "sample") {
    try {
      return await analyze(
        new File([await (await fetch("/sample.pdf")).blob()], "sample.pdf"),
      );
    } catch {
      return note("Sample unavailable");
    }
  }
  if (action === "jobform") return chooseJob();
  if (action === "privacy" || action === "info")
    return modal(
      action === "info" ? "About Arbor" : "Privacy & data",
      "<p>Arbor is an independent project for the Alumnx AI FDE Talent Hunt by B Mubashshir Alam Khan. It retrieves reviewed answers from the program overview and uses a local classifier for sentiment.</p><p>" +
        esc(privacy) +
        '</p><a target="_blank" rel="noreferrer" href="' +
        source +
        '">Read the official overview</a>',
    );
  if (action === "options")
    return modal(
      "Conversation",
      button("allusage", "Usage & cost", "Activity", "nav", true) +
        button("export", "Export conversation", "Download", "nav", true) +
        button("info", "About the guide", "Info", "nav", true) +
        button("delete", "Delete conversation", "Trash2", "nav danger", true),
    );
  if (action === "delete")
    return modal(
      "Delete this chat?",
      "<p>This removes its messages, résumé summary and feedback from this browser.</p>" +
        button("confirm", "Delete chat", "Trash2", "green", true),
    );
  if (action === "export") return saveFile();
  if (action === "saved") {
    let all = new Map(
      chats
        .flatMap((c) => c.turns.flatMap((t) => t.jobs || []))
        .filter((j) => j.saved)
        .map((j) => [j.url, j]),
    );
    return modal(
      "Saved jobs",
      [...all.values()].map(listing).join("") ||
        "<p>Use the bookmark on a job to save it here.</p>",
    );
  }
  if (action === "save") {
    let all = chats
        .flatMap((c) => c.turns.flatMap((t) => t.jobs || []))
        .filter((j) => j.url === decodeURIComponent(arg)),
      value = !all.some((j) => j.saved);
    all.forEach((j) => (j.saved = value));
    store();
    render(false);
    if (dialog.open) dialog.close();
    return note(value ? "Job saved" : "Bookmark removed");
  }
  if (action === "allusage" || action === "usage")
    return modal(
      action === "usage" ? "Response usage" : "Conversation usage",
      breakdown(
        action === "usage" ? chat.turns[+arg].stages : fold(chat.turns),
      ),
    );
  if (action === "vote") {
    let m = chat.turns[+arg];
    m.vote = m.vote === feedback[+extra] ? null : feedback[+extra];
    store();
    render(false);
    return note(m.vote ? "Feedback saved · " + m.vote : "Rating cleared");
  }
  dialog.close();
  drawer = action === "menu";
  if (action === "confirm") {
    chats = chats.filter((c) => c !== chat);
    if (!chats.length) chats.push(fresh());
    chat = chats[0];
  }
  if (action === "new") {
    chat = chats.find((c) => !c.turns.length) || fresh();
    chats = [chat, ...chats.filter((c) => c !== chat)];
    searchText = "";
  }
  if (action === "open" || action === "focus")
    chat = chats.find((c) => c.id === arg) || chat;
  if (["back", "new", "confirm", "open"].includes(action)) {
    screen = "chat";
    draft = "";
  }
  if (action === "analytics" || action === "focus") {
    screen = "report";
    filter = arg || "";
  }
  store();
  render();
});
document.addEventListener("input", (e) => {
  if (e.target.id === "find") {
    searchText = e.target.value.toLowerCase();
    $("threads").innerHTML = history();
  }
  if (e.target.id === "message") {
    draft = e.target.value;
    e.target.style.height = "auto";
    e.target.style.height = Math.min(112, e.target.scrollHeight) + "px";
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "filter") {
    filter = e.target.value;
    render();
  }
  if (e.target.id === "resume") analyze(e.target.files[0]);
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.id === "jobform") run("Find jobs " + $("query").value.trim());
  else if (e.target.id === "composer") run($("message").value.trim());
});
document.addEventListener("keydown", (e) => {
  if (
    e.key === "Enter" &&
    !e.shiftKey &&
    !e.isComposing &&
    e.target.id === "message"
  ) {
    e.preventDefault();
    $("composer").requestSubmit();
  }
  if (e.key === "Escape" && drawer) {
    drawer = false;
    render();
  }
});
render();
