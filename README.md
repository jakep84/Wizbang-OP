# Wizbang-OP

Wizbang International's fixed-price software services and internal opportunity management platform.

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

Both applications use plain HTML, CSS and JavaScript. No package installation or build step is required.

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

The applications are independent static websites. Use the appropriate application directory as the static publish root. No environment variables are necessary for the current implementation.

- Main business domain: `wizbang.tech` (custom-domain verification is managed separately).
- [Rescue Desk](https://wizbang-rescue-desk.fullshrew257.chatgpt.site)
- [Opportunity Engine](https://wizbang-opportunity-engine.fullshrew257.chatgpt.site)

The deployments linked above are managed separately from this GitHub repository. A commit to this repository does not automatically redeploy them.

## Privacy and data

The Opportunity Engine is intended for authorized internal users. It has no application-layer authentication: production hosting **must enforce access control**. Do not publish the internal app as an unrestricted public website.

Opportunity and ledger data are stored locally in the browser, not in this repository or a shared database. The built-in sample records are illustrative and excluded from real pipeline metrics. Export backups regularly and keep prospect records and financial exports private.

Opportunity discovery uses manual, on-demand public API requests and search/verification links; it does not scrape websites or send messages. Outreach drafts require human review and sending.

## Tests

Run the discovery query, parsing, qualification and deduplication unit tests with Node.js:

```bash
node --test tests/discovery.test.cjs
```

## Contact

Wizbang International · [jake@wizbang.tech](mailto:jake@wizbang.tech)
