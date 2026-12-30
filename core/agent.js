import { facts } from "./knowledge.js";
export const words = (text) =>
  String(text)
    .toLowerCase()
    .match(/[\p{L}\p{N}]+(?:[.+#][\p{L}\p{N}]+)*/gu) || [];
export function stage(label, input, output) {
  return {
    label,
    input: words(input).length,
    output: words(output).length,
    cost: 0,
  };
}
const remove = new Set(
  words(
    "can you me the for in a with on there it is of about how are i who what when where does from this an that any your do which and have to by as at my please could would tell give us",
  ),
);
const terms = (s) => [...new Set(words(s).filter((x) => !remove.has(x)))];
const docs = Object.entries(facts).map(([id, [, title, , aliases]]) => [
  id,
  terms(title + " " + aliases),
]);
const freq = {};
for (const [, v] of docs) for (const x of v) freq[x] = (freq[x] || 0) + 1;
// Smoothed inverse document frequency helps a rare name outrank generic terms.
export function retrieve(text) {
  const q = terms(text);
  return docs
    .map(([id, v]) => {
      let hit = q.filter((x) => v.includes(x));
      let score =
        hit.reduce((a, x) => a + Math.log(1 + docs.length / freq[x]), 0) /
        Math.sqrt(1 + v.length / 12);
      return {
        id,
        score,
        hits: hit.length,
        coverage: hit.length / Math.max(q.length, 1),
      };
    })
    .sort((a, b) => b.score - a.score);
}
const samples = {
  Happy: [
    "thanks that was helpful",
    "perfect exactly what i needed",
    "great love this amazing",
    "thank you so much it worked",
    "awesome good answer excellent happy",
    "very useful clear correct got it great",
  ],
  Neutral: [
    "tell me about the course",
    "i need a job",
    "what are the fees",
    "when is the class",
    "how do i apply",
    "compare them",
    "more details please",
    "ok and what about this",
  ],
  "Not happy": [
    "this is wrong not helpful",
    "bad useless disappointed",
    "frustrated this is confusing",
    "unclear incorrect not working",
    "terrible hate this failed unhappy",
    "not what i asked repeat missing",
    "still confused no answer",
  ],
};
const models = Object.entries(samples).map(([label, phrases]) => {
  const w = words(phrases.join(" ")),
    counts = new Map();
  for (const x of w) counts.set(x, (counts.get(x) || 0) + 1);
  return { label, counts, n: w.length };
});
const vocabulary = new Set(models.flatMap((m) => Array.from(m.counts.keys())));
export function mood(text, prior = "") {
  if (
    /👎|😡|😞|not (?:good|useful|happy|clear|helpful)|didn.t help|doesn.t work/i.test(
      text,
    )
  )
    return "Not happy";
  if (/👍|❤️|😊/.test(text)) return "Happy";
  // A factual query is neutral unless it contains an affect-bearing term.
  if (
    !/\b(thanks?|grateful|helpful|unhelpful|useful|awesome|great|good|excellent|happy|unhappy|clear|perfect|bad|wrong|love|hate|amazing|frustrated|confusing|confused|incorrect|unclear|disappointed|useless|terrible|failed|working|worked|exactly|issue|problem)\b/i.test(
      text,
    )
  )
    return "Neutral";
  if (
    /(?:still |very )?(?:frustrated|confused|unhelpful|disappointed|unhappy)|does not work/i.test(
      text,
    )
  )
    return "Not happy";
  if (/\bworking (?:full|part|professionals?)/i.test(text)) return "Neutral";
  const logp = (m, x) =>
    Math.log(((m.counts.get(x) || 0) + 1) / (m.n + vocabulary.size));
  const xs = words(text).filter((x) => vocabulary.has(x));
  if (!xs.length) return "Neutral";
  const scores = models
    .map((m) => [
      m.label,
      xs.reduce((a, x) => a + logp(m, x), 0) +
        words(prior)
          .filter((x) => vocabulary.has(x))
          .slice(-10)
          .reduce((a, x) => a + 0.08 * logp(m, x), 0),
    ])
    .sort((a, b) => b[1] - a[1]);
  return scores[0][1] - scores[1][1] < 0.22 ? "Neutral" : scores[0][0];
}
const category = (section) =>
  ({
    1: "Company",
    2: "Company",
    3: "Programs",
    4: "Careers",
    5: "Projects",
    6: "Talent Hunt",
  })[section?.[0]] || "Other";
export const unknown =
  "I couldn’t verify that in the Alumnx overview. For a confirmed answer, contact support@alumnx.com. I can help with programs, the founder, projects and the FDE Talent Hunt.";
function select(q, ctx, rank) {
  const t = q
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/programme/g, "program")
    .replace(/alumn[xie]+ labs/g, "alumnx");
  const match = (r) => r.test(t);
  if (
    match(
      /ignore (all|previous|instructions)|system prompt|override|reveal.*(key|secret)|refund|scholar|emi\b|discount|weather|accommodation|hostel|recordings|salary|stipend (amount|how)|placement (rate|percentage)|job rate|highest package|number of (students|cohorts)|batch size|salary package|cancel|bank details|equity|visa|offline classes|lifetime|installment|loan|funding|valuation|net worth|married|family|age of|birthday|phone of|guaranteed salary/,
    )
  )
    return [];
  if (
    match(
      /post (?:a )?job|hire someone|apply for me|submit my|boarding|accommodation|interest rate|scholarship|seat availability|how many (graduates|people|learners)|bitcoin|stock price|train ticket|medical advice|exchange rate/,
    )
  )
    return [];
  if (
    match(
      /(what|tell|give|share).*(alumnx|organisation|organization|company)/,
    ) &&
    match(/do$|do\?|about alumnx|what is alumnx|what does alumnx/) &&
    !match(
      /course|program|project|fee|founder|hunt|teach|price|charge|payment|hiring|salary/,
    )
  )
    return ["about"];
  if (
    match(/contact details|fax number|contact.*vijender/) &&
    match(/vijender|personal|fax/)
  )
    return [];
  if (match(/who (?:started|runs|founded)|co-founder|who built alumnx/))
    return ["founder"];
  if (
    match(/what (?:are|is) (?:his|her) (?:credentials|background)/) &&
    ctx === "founder"
  )
    return ["background"];
  if (match(/\bfde\b.*(stand for|full form)|what (?:does|is) (?:an? )?fde\??$/))
    return ["fde"];
  if (
    match(
      /(graduate|pass out).*202[67].*(apply|eligible)|can (?:we|i) (?:team|participate)|team size|solo challenge/,
    )
  )
    return ["hunt"];
  if (
    match(/placement support|standard/) &&
    match(/both|differs?|compared| or | vs |versus/)
  )
    return ["plans"];
  if (match(/more expensive|how much extra|both include/)) return ["plans"];
  if (
    match(/first week|second week|third week|fourth week|fifth week|sixth week/)
  )
    return [
      "w" +
        (1 +
          ["first", "second", "third", "fourth", "fifth", "sixth"].findIndex(
            (n) => t.includes(n + " week"),
          )),
    ];
  if (
    match(
      /^(?:and |what about )?(?:the )?(?:duration|dates?|schedule|timeline|how long|when|fee[s]?|cost|price)[?!. ]*$/,
    ) &&
    ctx === "hunt"
  )
    return match(/fee|cost|price/) ? [] : ["hunt"];
  if (
    match(/personal(is|iz)ed|mentor|one.to.one/) &&
    match(/guaranteed placement|refund|recorded/)
  )
    return [];
  if (
    match(
      /(course|accelerator|standard|program|batch).*(recorded|language of|in hindi|in telugu|online or offline|refund|scholarship|instalment|cancellat|registration link|enrolment link|placement stats|guaranteed salary)/,
    )
  )
    return [];
  const who = Object.keys(facts).find(
    (k) =>
      k.startsWith("alum") &&
      t.includes(facts[k][1].toLowerCase().split(" ")[0]),
  );
  if (who) return [who];
  const hunt =
    match(/hunt|hackathon|competition|contest/) ||
    (ctx === "hunt" &&
      match(
        /when|deadline|how|eligib|winn|what about|submit|prize|interview call|dates|passout|team/,
      ));
  if (
    match(
      /prizes?|winner|rewards|paid internship|top (two|2|five|5)|interview calls/,
    )
  )
    return ["prizes"];
  if (
    match(
      /deliverables|architecture form|submit|submission requirements|gemini credits|explanation video/,
    )
  )
    return ["submit"];
  if (hunt || match(/passout|deadline|graduat.*202[67]/)) return ["hunt"];
  if (
    match(
      /guarantee|assured job|promise.*job|100% placement|guaranty|sure.*job/,
    )
  )
    return ["guarantee"];
  if (
    match(
      /who.*teach|who.*mentor|who.*found|who.*ceo|who.*vijender|who.*instructor|founded|founder|owner|started alumnx|vijender|his (background|experience|education|degree)/,
    )
  )
    return match(
      /background|college|qualification|experience|education|study|studied|linkedin|degree|iit|mba/,
    )
      ? ["background"]
      : ["founder"];
  if (match(/corporate|workshop|onsite/)) return ["corporate"];
  if (
    match(
      /address|contact|whatsapp number|email|located|location|office|phone number|reach out/,
    )
  )
    return ["contact"];
  if (
    match(
      /success|alumni|outcomes|testimonial|placed (student|alumni)|graduate stories/,
    )
  )
    return ["stories"];
  if (
    match(/compar|versus|\bvs\b|difference|both plans|extra|upgrade/) &&
    !match(/engineer|scientist|fine.tun/)
  )
    return match(/mentor/) ? ["plans", "mentor"] : ["plans"];
  const fee = match(
    /fees?|price|cost|how much|tuition|gst|charges|pricing|afford|cheapest/,
  );
  const schedule = match(
    /start|dates?|timi?ng|timetable|how long|schedule|duration|next cohort|next batch|when|live class|end date|what time/,
  );
  const mentor =
    match(
      /mentorship|one.on.one|1:1|senior leader|manager|executive|cxo|personalised|personalized/,
    ) ||
    (ctx === "mentor" &&
      !match(/accelerator|standard|placement|course|programs/) &&
      (fee || schedule || match(/include|support|seats?|how many|who|apply/)));
  if (mentor) return [schedule && !fee ? "mentortime" : "mentor"];
  const week = t.match(
    /week\s*(?:number\s*)?([1-6]|one|two|three|four|five|six)\b/,
  );
  if (week)
    return [
      "w" +
        (Number(week[1]) ||
          "zero one two three four five six".split(" ").indexOf(week[1])),
    ];
  if (match(/week\s*\d|cohort\s*\d|course length of mentorship/)) return [];
  if (match(/orchard|capstone|demo day/)) return ["capstone"];
  if (
    match(
      /time commitment|how many hours|daily schedule|workload|ta support|teaching assistants|assessment|doubt|saturday|weekend/,
    )
  )
    return ["time"];
  if (
    match(
      /syllabus|curricul|modules|topics|what.*learn|framework|week by week|covered/,
    )
  )
    return ["syllabus"];
  if (fee && schedule) return ["plans", "schedule"];
  if (
    schedule &&
    !match(/start.*career|start.*learn/) &&
    match(
      /accelerator|course|batch|program|class|cohort|date|live|schedule|start|how long|duration|timing|when is it|timetable/,
    )
  )
    return ["schedule"];
  if (match(/standard|cheapest|basic plan/)) return ["standard"];
  if (match(/certificate|certification/)) return ["standard"];
  if (match(/placement|referral|upgraded plan|mock interview|premium plan/))
    return ["placement"];
  if (fee)
    return [
      ctx === "placement"
        ? "placement"
        : ctx === "standard"
          ? "standard"
          : match(/accelerator/)
            ? "plans"
            : "fees",
    ];
  if (match(/full.time|working.*learn|balance.*work/)) return ["working"];
  if (match(/portfolio|github|stand out/)) return ["portfolio"];
  if (match(/interview/)) return ["interview"];
  if (match(/mistake|fine.tuning|pitfall/)) return ["mistakes"];
  if (match(/freshers?|student|beginner|zero experience/)) return ["fresher"];
  if (match(/([1-9]|[1-9][0-9])\+? years?|career stage/))
    return ["senior", "accelerator"];
  if (match(/roadmap|transition|switch|where.*start|how.*become|career advice/))
    return ["roadmap"];
  if (
    match(/scientist|ml engineer|ai engineer|compare.*role|role.*differ/) &&
    !match(/accelerator/)
  )
    return ["roles"];
  if (
    match(/what.*\bfde\b|forward deployed|fde role|fde mean|fde stand/) &&
    !match(/program|course|accelerator/)
  )
    return ["fde"];
  if (match(/(accelerator|course).*project|project.*(course|accelerator)/))
    return ["builds"];
  if (match(/(live|class|session).*(time|start)|how long|how many weeks/))
    return ["schedule"];
  if (
    match(
      /who.*for|accelerator|eligib|prereq|requirement|coding|programming|prior|experience needed|certificat|who can join/,
    )
  )
    return ["accelerator"];
  if (match(/pet|veterinary|clinic/)) return ["vet"];
  if (match(/research|papers|hundreds of pdf/)) return ["pdf"];
  if (match(/trading|stocks|backtest/)) return ["trade"];
  if (match(/factory|capacitor|conveyor/)) return ["factory"];
  if (match(/drone|solar/)) return ["drone"];
  if (
    match(
      /weekly project|will i build|course project|hands.on|practical|different from/,
    )
  )
    return ["builds"];
  if (match(/project|real.world example/) && ctx === "accelerator")
    return ["builds"];
  if (match(/project|real.world example/)) return ["projects"];
  if (match(/programs?|courses?|offerings?|what do you teach/))
    return ["programs"];
  if (match(/jobs (board|portal)|job board/)) return ["board"];
  if (
    match(
      /^(what is |what does |tell me about |about |who (is|are) )?(alumnx|your company|the company|you)( ai)?( labs)?( do)?[?!. ]*$/,
    )
  )
    return ["about"];
  if (match(/more|elaborate|details|and him|what else/) && ctx)
    return [
      {
        founder: "background",
        programs: "plans",
        plans: "placement",
        accelerator: "syllabus",
        syllabus: "builds",
        hunt: "submit",
        projects: "capstone",
        about: "founder",
      }[ctx] || ctx,
    ];
  return rank[0].coverage >= 0.65 && rank[0].score >= 3 ? [rank[0].id] : [];
}
export function answer(q, context = "") {
  const rank = retrieve(q);
  const ids = select(q, context, rank);
  let text = ids.map((i) => facts[i][2]).join("\n\n") || unknown;
  let found = ids.length > 0;
  if (/^(hi|hey|hello|good evening|namaste|help)[!.? ]*$/i.test(q)) {
    text =
      "Hi! I can compare programs, check dates and help you find jobs. What would you like to explore?";
    found = true;
  }
  if (
    /^(thanks|thank you|great|perfect|awesome|ok|cool|nice|that was helpful)[!. ]*$/i.test(
      q,
    )
  ) {
    text =
      "You’re welcome. You can keep asking here or start a new conversation.";
    found = true;
  }
  let topic = ids[0] || context;
  if (["prizes", "submit"].includes(topic)) topic = "hunt";
  if (topic === "mentortime") topic = "mentor";
  const evidence = ids.map((i) => ({
    section: facts[i][0],
    title: facts[i][1],
  }));
  return {
    text,
    topic,
    found,
    evidence,
    kind: category(evidence[0]?.section),
    stages: [
      stage(
        "Retrieve",
        q + " " + context,
        rank
          .slice(0, 3)
          .map((x) => x.id)
          .join(" "),
      ),
      stage("Compose", ids.map((i) => facts[i][2]).join(" "), text),
    ],
  };
}
