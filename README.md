# Wizbang-OP

Wizbang International's fixed-price software services and internal opportunity management platform.

## Version 1.2: AI Scout

Opportunity Engine now includes a server-backed AI research inbox, source evidence, recommended offer, advertised budget, next step, and scan history. Records remain unqualified until a person reviews and imports them into their pipeline.

The scout writer accepts up to eight public signals per run, deduplicates canonical source URLs, and records each stable run ID once. It never applies for jobs, spends money, sends messages or marks a candidate as qualified. A scheduled ChatGPT task can research public sources and call the private Site's `submit_opportunity_scan` MCP tool. Scope: public project briefs, agency overflow, open bounties, remote or DC/Northern Virginia B2B work matching JavaScript/TypeScript, Python, C#, Unity and automation. Avoid W2-only listings, dubious work, inadequate budgets and paid application channels unless clearly labeled.

The private inbox and research run history are in D1; the established lead pipeline and cash ledger remain browser-local. The Worker requires owner-only production hosting; do not deploy it publicly. No AI API key or paid third-party lead source is configured. Schedule execution depends on ChatGPT task availability and access to the private Site. Public listings can become unavailable; confirm before pursuing.

## Version 1.1: live discovery

- On-demand discovery of local business directory records through OpenStreetMap's Overpass API, using approximate market centers or manually entered coordinates. No geocoding service is used.
- Public GitHub issue search for potential work signals such as bounty labels or paid-work titles. These are not verified paid contracts.
- Result review queue with source links, unqualified lead import, stable source IDs and duplicate detection.
- Up to 20 results per call, a 15-minute browser cache, a minimum 30-second interval and a maximum 12 remote searches per rolling 24 hours in the current browser. No automatic polling or retry.
- New prospects contribute zero to weighted pipeline estimates until qualified. Actual cash is recorded separately in the ledger.

The public APIs can be incomplete, rate-limited or temporarily unavailable. Manual search remains available. Verify a specific business need and appropriate outreach channel before contacting anyone. Follow the service terms and usage guidance: [OpenStreetMap attribution and ODbL](https://www.openstreetmap.org/copyright), [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API), [GitHub REST search](https://docs.github.com/en/rest/search/search), and [GitHub rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api).

Existing locally stored leads are retained. Version 1.1 adds an optional `sourceId` field to exported lead records.

## Applications

| App | Purpose |
| --- | --- |
| `apps/rescue-desk` | Public service landing page, fixed-price offers and email inquiry form |
| `apps/opportunity-engine` | Internal prospect discovery, lead scoring, pipeline, outreach drafting and cash tracking |

The public sales page and browser UI use plain HTML, CSS and JavaScript. The private Engine is deployed as a Cloudflare Worker with D1. The server build has no npm dependencies.

## Development

Run each application from the repository root in a separate terminal:

```bash
python -m http.server 8000 --directory apps/rescue-desk
```

```bash
python -m http.server 8001 --directory apps/opportunity-engine
```

Open http://localhost:8000 for the Rescue Desk and http://localhost:8001 for the Opportunity Engine.

## Services

- **Technical Diagnostic**: $250
- **Software Rescue**: $1,000
- **Business Automation**: $1,500

Project inquiries are prepared as email drafts addressed to `jake@wizbang.tech`. The customer must send the draft from their own email client. No form data is collected by the static site.

## Deployment

The Rescue Desk remains static. The Opportunity Engine production build embeds its HTML/JS assets into a Worker. On Sites, retain the owner-private project, declare D1 binding `DB` and capability `mcp`, apply the SQL migration under `apps/opportunity-engine/drizzle`, and bundle using `node apps/opportunity-engine/server/build.mjs <output-worker-path>`. A static local preview supports the existing browser pipeline but not the cloud research inbox. No external API credentials are required.

- Main business domain: `wizbang.tech` (custom-domain verification is managed separately).
- [Rescue Desk](https://wizbang-rescue-desk.fullshrew257.chatgpt.site)
- [Opportunity Engine](https://wizbang-opportunity-engine.fullshrew257.chatgpt.site)

The deployments linked above are managed separately from this GitHub repository. A commit to this repository does not automatically redeploy them.

## Privacy and data

The Opportunity Engine is intended for authorized internal users. It has no application-layer authentication: production hosting **must enforce access control**. Do not publish the internal app as an unrestricted public website.

Pipeline and ledger data are stored locally in the browser, not in this repository or a shared database. The built-in sample records are illustrative and excluded from real pipeline metrics. Export backups regularly and keep prospect records and financial exports private.

Opportunity discovery uses manual, on-demand public API requests and search/verification links; it does not scrape websites or send messages. Outreach drafts require human review and sending.

## Tests

Run discovery and server integration tests with Node.js 24 (built-in SQLite):

```bash
node --test tests/*.test.*
```

## Contact

Wizbang International · [jake@wizbang.tech](mailto:jake@wizbang.tech)
