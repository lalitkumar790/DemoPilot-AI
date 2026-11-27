# DemoPilot AI

Evidence-led project review, timed demo planning, rehearsal cues, WebMCP tools and local screen recording.

## Hosted beta
This Node.js/Vercel adaptation of the local Python MVP inspects up to four public HTTPS pages or GitHub metadata/README. It blocks private and reserved IPv4 targets, pins the DNS result, validates TLS, does not follow redirects, bounds request size and duration, and never executes remote JavaScript. This is not a comprehensive security audit. Public endpoint rate limiting/authentication is still needed for wider use.

The planner is explicitly template-assisted, not an LLM. Full browser exploration, AI generation, code audit, webcam and speech analysis are future features. Documentation is not functional validation.

## Run
Node.js 22, npm test, npx vercel dev. No API key required. Browser recording requires a supported desktop browser and HTTPS or localhost. Select the demo tab and grant microphone permission; stop, preview and save locally. The video is not uploaded. Native WebMCP is experimental; normal UI works without it.

## Tests
npm test checks URL restrictions, public IP filtering, page extraction, GitHub README handling, duration totals, exploration, errors and invalid inputs. Vercel build runs tests. Native recording and WebMCP require real browser validation.
