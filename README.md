# Wizbang-OP

Wizbang International's fixed-price software services and internal opportunity management platform.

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

Opportunity discovery is assisted by search and verification links; it does not autonomously scrape websites or send messages. Outreach drafts require human review and sending.

## Contact

Wizbang International · [jake@wizbang.tech](mailto:jake@wizbang.tech)
