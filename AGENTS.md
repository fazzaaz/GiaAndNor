# Gia & Nor — shared AI development instructions

These instructions apply to ChatGPT/Codex, Claude Code and other coding agents working in this repository.

## Single source of truth
- Repository: fazzaaz/GiaAndNor. The default branch is main. Website: https://www.giaandnor.se.
- Before any task, read README.md and inspect the latest main, open PRs and relevant files. If using a local clone, fetch origin and start from current origin/main; preserve any uncommitted user work.
- Use a separate, descriptive branch per task (chatgpt/<task> or claude/<task>). Never force-push, overwrite another agent's changes, or commit directly to main for website changes.
- Make focused commits and open a pull request describing what changed, test results, limitations, and any preview link. If another agent is working on the same files, coordinate through the PR before editing or merging.
- Do not merge or publish website changes to production without the owner's explicit approval. Review the current diff and resolve conflicts before merging. GitHub is the handoff channel; do not assume access to the other agent's private conversation.

## Project structure and constraints
- Static showroom, generated from Liquid templates and locale JSON. Node.js >=20; npm run build produces dist/. See README.md for details.
- Edit source files in src/, not generated dist/. Preserve the Swedish (/sv/), English (/en/) and Arabic (/ar/, RTL) versions, translating changed user-facing content consistently.
- Preserve existing design, structure, copy, functionality, SEO and accessibility unless the task specifically requests changes. Do not introduce paid dependencies, checkout or tracking without approval.
- Cloudflare Pages hosts the website. Do not change DNS, domains, deployment settings, secrets, or email configuration without explicit approval. Never commit credentials or personal customer information; the GitHub repo is public.
- Before requesting review, run npm run build and npm test when execution is available; check affected languages, mobile layout and form behavior as relevant. Use mock email for local form testing; do not send real customer emails. If tests cannot be run, disclose that and do not claim they passed.
- Use Cloudflare preview deployments for review when enabled. Confirm the deployment status and actual preview/production URL before claiming publication.
