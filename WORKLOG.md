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
2. [ ] Temporal implementation, API, worker and scenario suite; validate and commit.
3. [ ] React UI and end-to-end request cancellation; validate and commit.
4. [ ] Documentation, CI and strict final review; validate and commit.

## Current status
Assignment analyzed. Local Git repository initialized. No existing starter code provided. Dependencies installed and lockfile generated. Typecheck and all five unit tests passed (contracts, selection and mock HTTP behavior).
Repository target: account requested by candidate; connected identity does not match. Do not push to wrong owner. No remote configured yet.
Latest verified implementation commit: none (see `git log -1` once committed; use previous verified commit here to avoid self-referential hashes).

## Setup, paths and next steps
Requires Node 22+ and Temporal development server. `npm ci`, then `npm run dev` once implementation is complete. See README for final instructions.
- `src/shared/`: contracts and selection
- `src/server/`: HTTP API and supplier routes
- `src/temporal/`: activities, workflow, worker
- `src/web/`: React interface
- `tests/`: unit and workflow tests

Next: implement Temporal activities, workflow, API and workflow scenario tests.
Outstanding: confirm AI policy, deadline, repository authorization and deployment requirement.
