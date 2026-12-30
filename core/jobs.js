import { snapshot } from "./snapshot.js";
import { words, stage } from "./agent.js";
export const catalog = [
  ...new Set([
    ...snapshot.flatMap((x) => x.skills),
    "Power BI",
    "Excel",
    "Tableau",
    "React",
    "AWS",
    "FastAPI",
    "TensorFlow",
    "Spark",
    "PostgreSQL",
    "Java",
    "Node.js",
    "Pandas",
    "Git",
    "Docker",
    "Linux",
    "Deep Learning",
    "LangChain",
    "NLP",
    "Statistics",
    "XGBoost",
    "scikit-learn",
    "Data Engineering",
    "Data Analysis",
    "Data Visualization",
    "MCP",
    "Generative AI",
    "Kubernetes",
    "Go",
    "Rust",
    "Figma",
    "Marketing",
    "C++",
    "C#",
    "HTML",
    "CSS",
    "MongoDB",
    "Snowflake",
    "ETL",
    "LLMOps",
    "MLOps",
    "Azure",
    "GCP",
    "Redis",
    "Numpy",
    "Airflow",
    "Kafka",
    "Django",
    "Backend",
    "Frontend",
    "Transformers",
    "Testing",
  ]),
];
const aliases = {
  "Machine Learning": ["ml", "scikit learn", "xgboost"],
  LLM: ["llms", "large language models", "large language model"],
  "Data Science": ["data scientist"],
  "AI Agents": ["agentic ai", "ai agent"],
  Analytics: ["data analysis", "data analyst"],
  RAG: ["retrieval augmented generation"],
  "Forward Deployed Engineering": ["forward deployed engineer", "fde"],
  "Computer Vision": ["opencv"],
  SQL: ["postgresql", "mysql"],
  Python: ["python3"],
  "Node.js": ["nodejs"],
};
const norm = (s) => " " + words(s).join(" ") + " ";
export function skillsIn(text) {
  const plain = norm(text);
  return catalog.filter((s) =>
    ["C++", "C#"].includes(s)
      ? text.toLowerCase().includes(s.toLowerCase())
      : [s, ...(aliases[s] || [])].some((a) => plain.includes(norm(a))),
  );
}
export const degrees = [
  "B.Tech",
  "M.Tech",
  "B.Sc",
  "M.Sc",
  "B.E.",
  "BCA",
  "MCA",
  "MBA",
  "PhD",
  "Bachelor",
  "Master",
  "Diploma",
];
export function profile(text) {
  let skills = skillsIn(text);
  const study = degrees.filter((d) =>
    new RegExp(
      "\\b" + d.toLowerCase().replaceAll(".", "[. ]?") + "(?:s|\\b)",
      "i",
    ).test(text),
  );
  const duration = text.match(
    /\b(\d{1,2}(?:\.\d)?)\s*\+?\s*(years?|yrs?|months?)\b(?:\s+of)?(?:\s+(?:industry|work|professional))?\s+experience/i,
  );
  const title =
    text.match(
      /\b(?:data scientist|data analyst|data engineer|forward deployed engineer|software engineer|ml engineer|machine learning engineer|product manager|ai engineer|web developer|frontend developer|backend developer)\b/i,
    )?.[0] || "";
  const ranges = [
    ...text.matchAll(
      /\b((?:19|20)\d\d)\s*[-–—]\s*((?:19|20)\d\d|present|current)\b/gi,
    ),
  ];
  let years = duration
    ? Number(duration[1]) * (duration[2].startsWith("m") ? 1 / 12 : 1)
    : null;
  if (years === null && /fresher|entry.level|new graduate/i.test(text))
    years = 0;
  return {
    skills,
    degree: study.slice(0, 3),
    years: years == null ? null : Math.round(years * 10) / 10,
    title,
    dates: ranges.slice(0, 4).map((m) => m[0]),
  };
}
export const looksJob = (q) =>
  !/\b(post|create|publish|advertise|submit|guaranteed|promise|how to get|find me a guaranteed)\b/i.test(
    q,
  ) &&
  !/\b(guarantee\w*|placement|board|portal|promise|assured|referral|workshop|hunt|founder|alumni|interview)\b/i.test(
    q,
  ) &&
  (/(find|show|search|recommend|suggest|looking for|list|any|explore|match|available).{0,50}(engineer|developer|jobs?|work|role|opening|intern|vacanc|hiring|opportunit|position)/i.test(
    q,
  ) ||
    (/\b(jobs?|vacancies|openings|hiring|internships?|roles)\b/i.test(q) &&
      !/what is|what are|how.*get|my job|current job|full.time job|while working|career|compare|differences?/i.test(
        q,
      )));
export function jobQuery(q) {
  return q
    .replace(/\b(fde)\b/gi, "Forward Deployed Engineer")
    .replace(
      /\b(please|my|with|show|some|us|me|jobs?|roles?|find|i|am|want|to|a|an|the|for|in|looking|any|search|openings|available|job opportunities|recommend|matching|match|opportunities|suggest|positions|resume|can|you)\b/gi,
      " ",
    )
    .replace(/[^\p{L}\p{N} .+#-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}
export function rankJobs(rows, query, p) {
  const terms = words(query.replace(/\bfde\b/gi, "forward deployed engineer"))
    .map((x) => (x === "bangalore" ? "bengaluru" : x))
    .filter((x) => !["and", "or", "at", "on", "as", "india"].includes(x))
    .map((x) =>
      x === "internship" ? "intern" : x === "bangalore" ? "bengaluru" : x,
    );
  const target = words(p?.title || "");
  const find = new Set((p?.skills || []).map((x) => x.toLowerCase()));
  return rows
    .map((job) => {
      const pool = job.skills || [];
      const matches = pool.filter((s) => find.has(s.toLowerCase()));
      const gaps = pool.filter((s) => !find.has(s.toLowerCase()));
      const label = words(job.title);
      const text = words(
        [job.title, job.company, job.location, ...pool].join(" "),
      );
      const overlap = terms.filter((w) => text.includes(w)).length;
      const titleOverlap = target.filter((w) => label.includes(w)).length;
      const relevance = terms.length ? overlap / terms.length : 0;
      let fit = matches.length / Math.max(3, pool.length);
      const aligned = titleOverlap / Math.max(1, target.length);
      const junior = label.some((t) =>
        ["intern", "fresher", "junior", "trainee"].includes(t),
      );
      const senior = label.some((t) =>
        ["senior", "principal", "lead"].includes(t),
      );
      const early = p?.years != null && p.years < 2;
      const score =
        (p
          ? 55 * fit +
            20 * aligned +
            (early && junior ? 10 : 0) -
            (early && senior ? 25 : 0)
          : 0) +
        (p ? 15 : 90) * relevance +
        (terms.length
          ? (10 * terms.filter((w) => label.includes(w)).length) / terms.length
          : 0);
      return {
        ...job,
        matches,
        gaps,
        warning: early && senior ? "Check seniority requirements." : "",
        score: Math.round(score),
        visible: terms.length
          ? overlap >= Math.ceil(terms.length * 0.5)
          : !p || matches.length > 0 || titleOverlap > 0,
      };
    })
    .filter((x) => x.visible)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}
export async function search(q, p, send = fetch) {
  const query = jobQuery(q)
    .replace(/\b(data analyst|analyst)\b/gi, "Analytics")
    .replace(/\binternships?\b/gi, "intern");
  const summary = p
    ? [
        p.title,
        ...p.skills,
        ...p.degree,
        p.years === null ? "" : p.years + " years",
      ]
        .filter(Boolean)
        .join(", ")
    : "";
  let rows = [],
    mode = "snapshot",
    reason = "MCP not connected";
  try {
    const result = await send("/api/jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, summary }),
    });
    if (!result.ok) throw Error();
    const data = await result.json();
    if (data.live) {
      mode = "live";
      rows = data.jobs;
      reason = "";
    } else if (data.error) reason = data.error;
  } catch {
    reason = "Portal unavailable";
  }
  if (mode === "snapshot") rows = snapshot;
  const jobs = rankJobs(rows, query, p);
  const text = jobs.length
    ? p
      ? "I ranked these roles by skill overlap, title and experience. Check the missing skills against the full posting."
      : "Here are the closest listings. Attach a résumé to see which skills line up."
    : "No close matches for that search. Try a shorter role title, a skill or another city.";
  return {
    text,
    kind: "Jobs",
    mode,
    reason,
    jobs,
    topic: "jobs",
    found: !!jobs.length,
    stages: [
      stage(
        "Search",
        query + " " + summary,
        rows.map((x) => x.title).join(" "),
      ),
      stage(
        "Rank",
        rows.flatMap((x) => x.skills).join(" "),
        jobs.map((x) => x.title + " " + x.matches.join(" ")).join(" "),
      ),
    ],
  };
}
