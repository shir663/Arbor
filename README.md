# Arbor | Alumnx AI Labs guide

**B Mubashshir Alam Khan** · AI FDE Talent Hunt

[Open the app](https://arbor-alumnx-663.beautifularrow128.chatgpt.site) · [Architecture](docs/Arbor-Architecture.pdf) · [Try the fictional PDF](examples/sample.pdf) · [Word sample](examples/sample.docx)

Arbor helps prospective learners choose a program, check a claim against the official overview and compare their skills with public Alumnx job postings. No login or paid model key is required for the included demonstration.

## Try it in two minutes

1. Choose **Compare programs** and ask “When does it start?” Open the source citation, then ask about refunds. The first answer should include the January dates. The refund question should be declined.
2. Choose **Happy** on one reply. Select the paperclip, then **Try a fictional résumé**. The PDF is parsed on the device. The public snapshot ranks the eBay AI and Automation role first for this sample. Save a role with the bookmark.
3. Open **Analytics**. Compare human ratings with inferred tone, filter by conversation and open a response to examine the processing stages. Return to the chat and reload the page to check memory.

## Run locally

Use Node.js 22.13+ and npm. The reference build used Node.js 24. From the repository root run

```sh
npm ci
npm test
npm run build
npm start
```

Open http://127.0.0.1:4173. Rebuild and restart after editing. The build embeds the UI, a fictional sample and PDF.js into one ES module at `dist/server/index.js`. A Worker-compatible host can run the exported fetch handler. The small local HTTP adapter passes in environment variables without exposing them to the browser.

## Search modes

**Live mode** requires your own Alumnx MCP URL. Log in to [Alumnx Jobs](https://alumnx.com/jobs), choose **Connect through MCP**, and configure **ALUMNX_MCP_URL** as a runtime secret on your server. Redeploy and test both a text query and a fictional résumé. Never put the URL in client code, a screenshot or a commit. For a local run in PowerShell 7 use

```powershell
$env:ALUMNX_MCP_URL = Read-Host 'Private Alumnx MCP URL' -MaskInput
npm start
```

A server-only allowlist restricts tools to `search_jobs_by_keyword` and `search_jobs_by_resume`. The adapter negotiates Streamable HTTP, discovers argument names at runtime, handles JSON or event streams and keeps HTTPS links from the results. It rejects unexpected hosts, disables redirects, limits read size and applies a timeout and per-instance request budget. The budget is best effort. Use a central rate limiter before a high-traffic launch.

**Snapshot mode** is explicit. Without a configured connection, or on a portal error, the app ranks 15 public Alumnx cards observed on 31 December 2026 IST. Titles, skills, employers and links came from public listing pages. Vacancies may have closed. A successful live search with no hits stays empty. The live connector passed protocol tests using mocks only. Participant account access was unavailable during the reference run.

## Technical choices

| Need | Implementation and trade-off |
| --- | --- |
| Grounded answers | Reviewed fact cards cite numbered sections of the [official knowledge base](https://docs.google.com/document/d/1XV5_rqBboCG7tc4SBrIL7GI1VSVTtpEV2TO4MlVrtyk/edit?usp=sharing). Topic rules and an inverse-document-frequency ranker select cards. Low-confidence inputs return a support contact. Updating the overview requires reviewing the cards. |
| Context | The current thread stores recent topic, extracted skills, answers, sources, saved roles and ratings in browser storage. Different browsers do not share history. |
| Résumés | PDF.js reads text PDFs up to 15 pages. A filtered DOCX extractor reads the main XML document. Both have a 5 MB file limit. Scans need OCR and older .doc files need conversion. Date ranges can represent education or work, so the parser reports them separately from explicit experience. |
| Ranking | With a profile, skill coverage contributes up to 55 points, title overlap 20 and query alignment up to 25. Explicitly junior candidates receive a 10-point boost for junior roles and a 25-point penalty for senior roles. A three-skill denominator floor prevents sparse cards from dominating. These are ordering weights, not hiring probabilities. |
| Sentiment | A small local multinomial Naive Bayes classifier uses hand-labelled phrases, smoothing, context and negation checks. Uncertain questions default to neutral. A later expression of frustration or appreciation can update an unrated reply. Human feedback takes precedence. This is a weak signal, especially for sarcasm or mixed languages. |
| Usage | Input and output counts are actual local word tokens at stage boundaries. Intermediate tokens can recur across stages. There is no hosted text model in this build, so billed model cost is $0. Infrastructure and portal fees are outside this measure. |
| Analytics | The dashboard covers chats in this browser to avoid sharing private conversations between visitors. Satisfaction uses the fraction of Happy ratings among explicit responses. No fabricated metrics are seeded. |

## Validation notes

The automated suite covers knowledge slots, unsupported questions, follow-ups, local sentiment, profile extraction, ranking, both MCP tools, event stream decoding, origin checks and unsafe URLs. These are regression cases written with the implementation. They are not an independent accuracy estimate.

In browser checks, the same fictional PDF and DOCX produced an AI Engineer profile with a B.Tech and two years of experience. An early version treated an ordinary scheduling follow-up as positive feedback. A neutral fallback and regression test now guard that case. Long job results initially opened at the final card on mobile. The conversation now anchors the start of a long reply.

Use only fictional or personally owned résumés. The raw document, name and contact fields are omitted from the search payload. A caller can still type sensitive data into a chat, and local storage is accessible to anyone with this browser profile. Chat options include export and deletion. The app never applies for a job.

## Source map

- `core/knowledge.js` and `core/agent.js` contain reviewed answers, retrieval, context, sentiment and metering.
- `core/jobs.js` and `core/snapshot.js` contain profile extraction, matching logic and the public fallback.
- `client/` contains the responsive chat, document readers and analytics.
- `worker/` contains the server-side search boundary and HTTP handlers.
- `scripts/` contains build and local run commands. `test/` contains the Node test suite.
