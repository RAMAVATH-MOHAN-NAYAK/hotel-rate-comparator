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
6. [ ] Push verified history and remotely verify hosted demo (blocked on ChatGPT account connection).

## Current status
Assignment analyzed. Local Git repository initialized. No existing starter code provided. Dependencies installed and lockfile generated. Typecheck and all five unit tests passed (contracts, selection and mock HTTP behavior).
Repository target: `RAMAVATH-MOHAN-NAYAK/hotel-rate-comparator`. Verified owner in GitHub browser, changed empty repository from public to private, and sent invitation to assignment reviewer with user approval of standard collaborator access (includes write). GitHub reports one pending invitation; recipient must accept it. ChatGPT GitHub connection still identifies `sahil1418`; user declined temporary write access and intends to reconnect the app. No commits pushed yet.
Previous verified implementation commit: `d49e2a245dd023d79410a60c5251254c140e43c9` (see `git log -1` for the latest checkpoint; a commit cannot contain its own hash).

## Setup, paths and next steps
Requires Node 22+ and Temporal development server. `npm ci`, then `npm run dev` once implementation is complete. See README for final instructions.
- `src/shared/`: contracts and selection
- `src/server/`: HTTP API and supplier routes
- `src/temporal/`: activities, workflow, worker
- `src/web/`: React interface
- `tests/`: unit and workflow tests

Temporal milestone: actual local Temporal server, real HTTP supplier activities and API tested. All 13 named workflow/API scenarios (14 Node runner tests including parent suite) passed; confirmed five-second scope cancellation, third-attempt success, both workflow and HTTP-disconnect cancellation. Typecheck passed.
React milestone: responsive form, result card/supplier breakdown, loading, cancellation, validation, error and no-hotel states; optional per-search simulation controls. Production build and both Playwright browser tests passed against compiled JavaScript, real Temporal server and HTTP mock suppliers. Desktop and mobile screenshots captured and inspected. Initial browser launcher was unavailable; downloaded a compatible Chromium via npm outside the repository to run tests. Worker bundle now built ahead of time and worker concurrency bounded; API limits concurrent searches to 16 for demo.
Final milestone: README, architecture, interview notes, Dockerfile, Render Blueprint, GitHub Actions and screenshots completed. Final repeat of all 5 unit tests and 13 named real Temporal/API subtests passed (14 runner tests including parent). Built frontend/server/workflow bundle and both Playwright tests passed; screenshots inspected at 1440px and 390px. Docker daemon not available here; container build and remote deployment are unverified.
Next: confirm correct ChatGPT GitHub authorization, push genuine local commits, verify acceptance of reviewer invitation if available, connect Render, deploy and verify hosted URL.
Outstanding: user confirmed AI assistance, 8 PM IST deadline on 2026-12-29, requested hosted demo as well. Correct GitHub account authorization and hosting access are pending.
