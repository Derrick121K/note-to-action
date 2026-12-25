# Note to Action

A small AI organiser for turning a messy note into a reviewed summary and action board. Built for The Innoverse Junior Developer mini-project brief, using fictional examples rather than real business data.

## Run locally (Windows, macOS or Linux)

Install Node.js **22.9 or newer**. No dependencies are needed for the ordinary app.

1. Copy `.env.example` to `.env` (PowerShell: `Copy-Item .env.example .env`).
2. Add your own Groq API key to the `GROQ_API_KEY` value in that local file. Check that the configured model is enabled in your Groq account. No secret belongs in GitHub.
3. Run `npm start`. Open exactly **http://127.0.0.1:3000**.
4. Pick a fictional sample or paste a non-sensitive note. Confirm consent, analyse, inspect the exact source quote and edit/omit any incorrect items, then save. Search, sort and mark tasks done. Refresh to see browser-local persistence.
5. Run `npm test` for the included deterministic tests. No API key or external request is needed for those tests.

Groq's API is called by the Node server, not by browser JavaScript. The default `openai/gpt-oss-20b` is configurable. See [Groq API docs](https://console.groq.com/docs/api-reference) and [model deprecations](https://console.groq.com/docs/deprecations). There is no simulated fallback: if a key or the provider is unavailable, the app displays an explicit error. The employer can run the project locally with their own free-tier key; free-tier limits and model availability can change.

## Architecture and choices

- A dependency-free Node HTTP server serves the UI and calls the model server-side. It is bound to loopback, not a publicly hosted service.
- A structured JSON prompt treats notes as data, not executable instructions; owner, deadline and action evidence must be grounded in an exact quote.
- The server validates the JSON and limits note size, output size and concurrent model requests. It removes actions lacking source evidence and unsupported owner/date phrases; the human still checks assignment and meaning.
- The review screen is deliberate: extraction never automatically creates a task. The user can edit or omit proposals. Dates remain blank if absent, and relative dates such as "today" remain literal unless the user confirms a calendar date.
- The board collects tasks across notes with priority, optional owners/dates, search, status and saved summaries; localStorage keeps the data on this browser. It is not encrypted or synced.
- Vanilla HTML/CSS/JS keeps the mini-project understandable and portable. A responsive three-step workspace combines capture, editable review and an action board with progress, status badges and search. It uses keyboard-accessible native inputs and respects reduced-motion preferences; no account, backend database or paid hosting is required.

## Test evidence and acceptance

`public/samples.json` contains three fictional notes. Run `npm test`: the tests use intentionally fixed **mock model responses**, exercise the real HTTP endpoint, validate all three samples, confirm ambiguous owner/date removal, reject fabricated quotes and invalid input. They do not establish live model output quality.

Expected human acceptance for the actual AI provider:
- **Client proposal:** extract Aisha's draft due 2027-01-05, Thabo's pricing review with no due date, mailbox check with literal "today" and high priority. Do not turn the tentative expansion into a task.
- **Study group:** Daniel's slides on 2027-01-07 and an unassigned accessibility check with no deadline.
- **Ambiguous notes:** design sketch has no assigned owner or date; Zanele is only mentioned in historical context. No speculative dashboard task.

Use the three samples with a real key, compare the actual model result with these expectations, and record deviations honestly. Save tasks for each sample, edit one, mark one done, refresh, check search/filter, clear data when finished. The optional `test/browser-smoke.mjs` uses Playwright (install it separately if desired) and a mock server; the cloud environment lacked the Chromium binary, so this smoke could not complete there. Browser/device acceptance and real Groq requests remain unverified.

## Use of AI during development

AI assistance was used to design the small architecture, draft implementation, create fictional samples, and develop the validation tests. The code was reviewed against the brief and mock cases. Derrick should review this implementation, run the three real AI samples, and add his own observed results and changes before submission; no claim is made that he personally completed these checks yet.

A source review found an actual stale-preview bug in the first AI-assisted draft: a failed second analysis left the first result available to save, and saving could erase a newer draft. The corrected flow invalidates the prior preview at request start, captures the exact consented input, disables draft controls during analysis, and clears the editor after save only if it still matches the reviewed snapshot. The optional browser test includes these scenarios, but has not completed in this environment. Mock-injected servers now also show an explicit MOCK DEMO label.

Another actual problem: the initial browser smoke script used an ESM import of Playwright. The available Playwright package was exposed via the CommonJS resolver, so the test failed with `ERR_MODULE_NOT_FOUND`. The smoke script was changed to use `createRequire`; module resolution worked, but the environment still lacked the browser executable. The 7 dependency-free tests did run. Another model-selection correction occurred during development: official Groq documentation still lists Llama 3.3 under an enterprise model card, but the deprecation notice says free/developer tier support ended 16 August 2026. The configured default follows the recommended GPT-OSS model instead.

## Limitations and next steps

Model output may be incomplete, or a quote may contain a mentioned person who is not assigned the task. The summary itself is not mechanically verified. Human review remains essential. Notes are sent to a third-party AI provider only on explicit analysis consent; never paste private client records or personal identifiers. Browser storage is not encrypted and can be cleared or lost. This is a single-user local tool, not a production SaaS. With more time I would add exact date parsing with locale confirmation, export/import, stronger semantic evaluation, and automated full-browser/device acceptance.

## Public repository hygiene

Only commit the files in this folder. Never publish `.env`, secrets, confidential notes or actual customer data. Run `git status` before a commit. A live deployment is optional under the brief; the local run instructions above are the intended demo path.

