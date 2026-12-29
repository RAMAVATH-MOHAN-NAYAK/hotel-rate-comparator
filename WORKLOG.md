# Hotel rate comparator — development worklog

## Assignment and acceptance criteria
Build a full-stack TypeScript hotel search application for Tripare: React form (city, check-in, check-out), loading/success/error states, Node API at `/api/search-hotels`, Temporal workflow with concurrent HTTP activities and mock suppliers at `/supplierA/hotels` and `/supplierB/hotels`. Compare offers and return the lowest rate.

Required tests: A cheaper, B cheaper, equal rates (deterministic A), A fails/B succeeds, both fail, one empty, both empty, slow supplier (>5s) canceled, A fails twice then succeeds, user cancellation.

Submission: GitHub repository with reviewer access, README setup, scripts for frontend/backend/worker, scenario tests, limitations. No hosted deployment is explicitly requested. No AI-usage policy or evaluation weights provided in the PDF; confirm before submitting.

## Design
- React + Vite and Express, strictly typed shared contracts; single npm project.
- Separate mock HTTP supplier process, API process, Temporal worker, frontend. Temporal owns retry, cancellation and durable orchestration; no database needed for read-only mock searches.
- Two activities start concurrently. Each gets a five-second budget across retries; up to three attempts, short exponential backoff. Scope cancellation is explicit; heartbeats propagate cancel to HTTP fetch. Parent cancellation is never mistaken for supplier failure.
- Lowest price across returned offers; tie: A before B, then hotel ID. Mock prices are USD total stay; not live quotes.
- Partial results include supplier status. Both empty: no hotels; both unavailable: explicit failure. If one empty and one unavailable, return no available hotels with partial-result status.
- HTTP disconnect cancels the workflow, including a disconnect during startup. Frontend AbortController cancels client request. No provider secrets.
- Deterministic per-attempt mock faults, not global mutable counters, allow reliable concurrent tests.
- Tests: Node's test runner for pure logic and HTTP validation; Temporal testing environment for real workflow/activities and HTTP mocks; manual frontend/build smoke checks.

## Milestones
1. [x] Scaffold, contracts, comparison and mocks; validate and commit.
2. [x] Temporal implementation, API, worker and scenario suite; validate and commit.
3. [x] React UI and end-to-end request cancellation; validate and commit.
4. [x] Documentation, CI and strict final local review; validate and commit.
5. [x] Verify correct GitHub owner, set repository to private, send approved reviewer invitation.
6. [x] Publish verified milestone snapshots to the authorized private GitHub repository.
7. [x] Verify GitHub Actions on the published source.
8. [x] Deploy hosted demo and verify public URL, runtime and representative scenarios.
9. [x] Correct completed-stay date validation and run regression suite after candidate-reported issue.
10. [x] Verify updated deployment and CI for the date-validation correction.
11. [ ] Reviewer accepts the pending invitation and candidate submits the repository/demo links.

## Current status
Assignment analyzed. Local Git repository initialized. No existing starter code provided. Dependencies installed and lockfile generated. Typecheck and all five unit tests passed (contracts, selection and mock HTTP behavior).
Repository target: `RAMAVATH-MOHAN-NAYAK/hotel-rate-comparator`. Verified owner in GitHub browser, changed empty repository from public to private, and sent invitation to assignment reviewer with user approval of standard collaborator access (includes write). GitHub reports one pending invitation; recipient must accept it. GitHub connection now identifies the correct account with push/admin permission. Published all five verified milestone source trees via the GitHub API; each generated remote commit has a new commit hash because the API creates it at publication, while the Git tree SHA matches the original exactly. No fabricated timestamps. Reviewer invitation remains pending.
Previous verified implementation commit: `a280292bbf90a3eae40fb635f346b71c1355154d` (see `git log -1` for the latest checkpoint; a commit cannot contain its own hash).

## Setup, paths and next steps
Requires Node 22+ and Temporal development server. `npm ci`, then `npm run dev` once implementation is complete. See README for final instructions.
- `src/shared/`: contracts and selection
- `src/server/`: HTTP API and supplier routes
- `src/temporal/`: activities, workflow, worker
- `src/web/`: React interface
- `tests/`: unit and workflow tests

Temporal milestone: actual local Temporal server, real HTTP supplier activities and API tested. All 13 named workflow/API scenarios (14 Node runner tests including parent suite) passed; confirmed five-second scope cancellation, third-attempt success, both workflow and HTTP-disconnect cancellation. Typecheck passed.
React milestone: responsive form, result card/supplier breakdown, loading, cancellation, validation, error and no-hotel states; optional per-search simulation controls. Production build and both Playwright browser tests passed against compiled JavaScript, real Temporal server and HTTP mock suppliers. Desktop and mobile screenshots captured and inspected. Initial browser launcher was unavailable; downloaded a compatible Chromium via npm outside the repository to run tests. Worker bundle now built ahead of time and worker concurrency bounded; API limits concurrent searches to 16 for demo.
Final milestone: README, architecture, interview notes, Dockerfile, Render Blueprint, GitHub Actions and screenshots completed. Final repeat of all 5 unit tests and 13 named real Temporal/API subtests passed (14 runner tests including parent). Built frontend/server/workflow bundle and both Playwright tests passed; screenshots inspected at 1440px and 390px. Docker daemon was not available locally; the Docker build was subsequently verified on Render.
GitHub Actions CI passed for the published implementation and documentation (runs [52506768721](https://github.com/RAMAVATH-MOHAN-NAYAK/hotel-rate-comparator/actions/runs/52506768721) and [52507060449](https://github.com/RAMAVATH-MOHAN-NAYAK/hotel-rate-comparator/actions/runs/52507060449)). Render account authenticated successfully and used its existing GitHub connection to deploy only the explicitly authorized repository. The Free Docker web service was built and reached Live status on the published checkpoint `675a72ca77f2a7c72f2ae98a271a831ed4285347` (source tree `d93f9f06465e8779e57cff1570672245f974873a`); no new broader GitHub permission grant and no paid plan. The service logs show actual Temporal CLI 1.11.0 startup, mock supplier port 3002, API port 10000 and successful health probe. [Hosted demo](https://staycheck-hotel-comparator.onrender.com/) and [health endpoint](https://staycheck-hotel-comparator.onrender.com/api/health) verified. Reviewer invitation was sent; acceptance is up to reviewer.
Outstanding: user confirmed AI assistance, 8 PM IST deadline on 2026-12-29, requested hosted demo as well. GitHub authorization, publication, CI and hosting are all verified. Immediate next step: candidate submits the links and reviewer accepts the outstanding invitation. Free-tier sleep and ephemeral Temporal history are explained in README.

## GitHub publication mapping
The original local commit history is retained in the Git bundle. GitHub API publication created a bootstrap commit for the actual .gitignore, then published each complete milestone tree at the time of upload.

| Local commit | Verified GitHub commit | Identical source tree |
|---|---|---|
| `5f13a4bc97e020e9c0365ae1cb96fd90f672f3a9` | `5d5fc95a56fdcd623ad4a0bea1983c01a2dde622` | `8f763bc434a50687f86776d9ae96203d97a3c354` |
| `047f548c4850e651fee480b56344ec347b820598` | `066abe12b02836685b8e3e1671b1ea9aa42c474b` | `bc471427cacaae91aeda6f3f227cf4733b9b9e9d` |
| `bf920fb5657cd89fb512b6900a9b4278696fcec9` | `b4a22ecd7c8c78fbdb9c46077f7c7bdee833e03b` | `44e015bfbd9f1ec7def45053b30bd95e11577010` |
| `d49e2a245dd023d79410a60c5251254c140e43c9` | `b4d896f9b8bbdb2800a9f98c4729dca4ed88cb52` | `8bdc99ace864b1acf14fcc17ca913c334791460a` |
| `9bc8b850c4fb65e22a78495886d17451c57c7abc` | `741ef5048f7750493a4362d79839edef0558cdd0` | `d87fa4a91bd7f428bc07d13340cc08bf5401fab9` |

The publication and provenance checkpoint `2ec5b6e94727bf7b29ec4a41226247f4de35504c` is published at `6998ddaa0ecf90c1ee7fd0301494222119f1e0f2` (tree `2cff31b06d561f80cf10fa67e32b93935db30adc`), verified against GitHub main. CI completed successfully at both `741ef504` and `6998dda`. See git log and the remote main branch for the latest checkpoint.

## Hosted smoke tests (December 29, 2026)

| Scenario | Observed result |
|---|---|
| Health endpoint | JSON status ok |
| Normal comparison, Mumbai, two nights | B wins at $200 vs A $214 (both 3 hotels, one attempt); repeat succeeded |
| A slow (8s), B normal | A timed out, B $200, partial warning; 5.7s displayed |
| A fails twice, A cheaper | A $160 wins on attempt 3 vs B $210; 2.6s displayed |
| Both return 503 | Explicit both-unavailable error and per-supplier status |
| Both slow; user clicks Cancel | Search canceled, controls restored; backend workflow cancellation verified in local automated tests |

Initial deployment succeeded in 1m 14s. Render's free-tier inactivity wake-up may take 50s or more; no separate inactivity wake duration measured. Do not represent the demo as production infrastructure.

## Date-validation correction (December 29, 2026)
The candidate reported that a search for December 17–28 still returned inventory after December 28. Previously only date format and ordering were enforced; this was documented as a limitation but is unsuitable for a booking search. The shared calendar now uses Asia/Kolkata (IST), requires check-in today or later and check-out strictly after check-in, and rejects completed stays at both the API and mock supplier endpoints. Native date picker minimums improve UX; shared validation remains authoritative for manually entered dates and direct HTTP requests. Editing search criteria clears the old quote. Tests now derive future fixtures from the current booking date rather than hard-coded dates that will expire. See `src/shared/dates.ts`, `src/shared/contracts.ts`, and `src/web/App.tsx`.

Verified locally: typecheck and production build passed, all 7 unit tests passed, all 14 named workflow/API scenarios passed (15 including parent suite; all original assignment scenarios retained), and all 3 Playwright browser tests passed against the compiled app and actual Temporal server. The initially missing local Chromium executable was replaced for testing with an npm-provided compatible binary outside the repository. Added tests verify expired dates rejected with HTTP 400 before supplier work, today-plus-one-night accepted, IST midnight/leap day/year transitions, date input constraints, and stale quotes cleared. Prior published checkpoint `0bcd5b473d1758f1e72d84d98518361c975ea9fd` passed CI run 52509964535 and was verified live. Published correction and verified matching Git tree `83fca60ac23ff4e61230a0673e3c64d71a27f802` at remote commit `06277dd93ed5dd9c58e05d3cf13622dd4b931b22`; [GitHub CI run 52515813131](https://github.com/RAMAVATH-MOHAN-NAYAK/hotel-rate-comparator/actions/runs/52515813131) completed successfully. Render auto-deploy reached Live in 53.5 seconds. On the live site, the exact candidate-reported Goa Dec 17–28 search returned 'Check-in cannot be in the past.' with no hotel quote; a Dec 29–30 same-day check-in returned B at $96 versus A $103; changing the check-out to Dec 28 cleared the quote and resubmission displayed 'Check-out cannot be in the past.' Check-in minimum was Dec 29; check-out minimum moved after check-in. The fix is verified. Next: submit the links, and confirm reviewer access when the invitation is accepted.
