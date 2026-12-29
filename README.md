# Staycheck — Hotel Rate Comparator

Staycheck compares hotel offers from two mock suppliers. Search for a city and dates, and it returns the lowest available total stay price along with the responses from both suppliers.

The interesting part is not the comparison itself. Suppliers are unreliable, so the search uses Temporal workflows and separate HTTP activities to make retry, deadline, and cancellation behavior explicit. One supplier going down does not make the other supplier's rate unusable.

**Live demo:** [staycheck-hotel-comparator.onrender.com](https://staycheck-hotel-comparator.onrender.com/) (free instance; allow time for startup).

![Search results](docs/screenshots/comparison.png)

[Mobile screenshot](docs/screenshots/mobile.png)

## Start locally

**Requirements:** Node.js 22 or newer, npm, and the [Temporal CLI](https://docs.temporal.io/cli/setup-cli). No database, supplier credentials or external API keys are required for this assessment.

```sh
npm ci
```

Start a Temporal development server in one terminal:

```sh
temporal server start-dev
```

Then run the application in a second terminal:

```sh
npm run dev
```

Open **http://localhost:5173**. Temporal's local workflow history is available at **http://localhost:8233**.

Optional: copy `.env.example` to `.env` if you need to override defaults. The Vite development proxy targets API port 3001; keep that default or change the proxy in `vite.config.mts` as well.

### Run components independently

| Command | Purpose |
|---|---|
| `npm run dev:web` | React / Vite (5173) |
| `npm run dev:api` | Express search API (3001) |
| `npm run dev:suppliers` | Supplier A and B mock HTTP endpoints (3002) |
| `npm run dev:worker` | Temporal workflow and activity worker |
| `npm run build` | Typecheck, React bundle, compiled server and prebuilt workflow bundle |
| `npm run start:api` | Compiled API serving the built frontend |
| `npm run start:suppliers` | Compiled mock supplier process |
| `npm run start:worker` | Compiled Temporal worker |

If you prefer a single local process group (Bash on Linux/macOS/WSL), stop other servers using the default ports first:

```sh
npm run build
npm run demo
```

Open http://localhost:3001. The script starts a real local Temporal server, suppliers, worker and API; Ctrl+C stops the group.

## Try the scenarios interactively

1. Enter Goa or any city. Check-in must be today or later and check-out must be strictly after check-in (booking dates use IST).
2. Submit **Compare hotel rates** to find the lowest offer.
3. Expand **Supplier simulation** to choose rate outcomes and fault behavior independently for each supplier.
4. To inspect a canceled workflow, set both suppliers to *Slow response*, start a search, and click *Cancel search* while it is running. The browser aborts the HTTP request; the backend cancels the running Temporal workflow, and the activities abort their HTTP calls.

The rate and fault settings are demo controls, not production supplier inputs.

## Request/response contract

`POST /api/search-hotels`

```sh
curl -s http://localhost:3001/api/search-hotels \
  -H 'Content-Type: application/json' \
  -d '{"city":"Goa","checkIn":"2027-02-28","checkOut":"2027-03-02","simulation":{"A":"normal","B":"normal","rates":"a-cheaper"}}'
```

The optional `simulation` object defaults to normal responses and balanced rates. Dates use ISO `YYYY-MM-DD`; past dates, invalid calendar dates, empty city names and equal or reversed dates are rejected with HTTP 400. Replace the example dates when they are no longer in the future.

Example response (the report arrays also include each supplier's returned mock hotels):

```json
{
  "outcome": "found",
  "best": {
    "hotelId": "central",
    "name": "Goa Central Hotel",
    "price": 160,
    "supplier": "A"
  },
  "partial": false
}
```

- **200:** either `found` with `best`, or `no_hotels` with `best: null`; complete supplier reports are always included.
- **400:** invalid input.
- **429:** active-search capacity reached.
- **502:** both suppliers unavailable; `error.code = SUPPLIERS_UNAVAILABLE`, with supplier reports.
- **503/504:** search service unavailable or workflow did not complete.

Mock endpoints (local only): `GET /supplierA/hotels` and `GET /supplierB/hotels`.

```sh
curl -s 'http://localhost:3002/supplierA/hotels?city=Goa&checkIn=2027-02-28&checkOut=2027-03-02&behavior=normal&rates=a-cheaper'
```

Each returns an array of `hotelId`, `name` and `price` objects. The activity sends its attempt number in the `x-supplier-attempt` header; this makes the fail-twice scenario independent for every workflow.

## Architecture

```mermaid
flowchart LR
    UI["React search UI"] -->|POST /api/search-hotels| API["Express API"]
    API -->|Start / await / cancel| T["Temporal service"]
    T <-->|Poll task queue| W["Temporal worker"]
    W --> WF["Search workflow"]
    WF -->|Concurrent activity A| A["Supplier A HTTP"]
    WF -->|Concurrent activity B| B["Supplier B HTTP"]
    A --> WF
    B --> WF
    WF --> C["Deterministic comparison"]
    C --> T
    T --> API
    API --> UI
```

- **Workflow:** deterministic orchestration, two cancellable scopes, comparison and result classification. Only activities execute network I/O.
- **Activities:** actual HTTP fetches; validate supplier payloads, retry transient failures, heartbeat and listen to Temporal cancellation. HTTP 4xx errors except 408/429 and malformed shapes are non-retryable.
- **API:** validates shared input, starts a unique workflow and waits for its result. A closed response before completion cancels its workflow. The entire workflow has a 20-second execution timeout for missing workers and infrastructure failure.
- **Mocks:** independent endpoints with configurable delays, empty responses, errors and two transient failures. Prices are deterministic based on requested dates, city and rate scenario.
- **Frontend:** typed form, loading and cancel controls, result/error/empty states and supplier-level status. One active browser request prevents stale results.

### Why these choices?

| Decision | Rationale |
|---|---|
| Parallel activities | Search latency follows the slower available response instead of the sum of both. |
| Five-second cancellation scope per supplier | Limits the whole supplier operation, including retries and queue delays, rather than giving each attempt another five seconds. |
| Maximum 3 attempts, 200ms initial retry interval | Meets the two-failures-then-success case; bounded retries prevent an outage from consuming the whole search indefinitely. |
| Wait for activity cancellation to complete | Confirms the HTTP activity has acknowledged cancellation before returning, ordinarily within a heartbeat interval; cleanup may add a small delay beyond five seconds. |
| Disconnection-triggered cancellation | Cancels real backend work, not only the loading spinner. A disconnect before the workflow handle arrives is handled too. |
| Deterministic tie-break | Compare by price, then A before B, then hotel ID; stable under replay. |
| No application database | Searches are read-only and ephemeral. Temporal stores workflow state; a separate database would add little value here. |

## Verification

```sh
npm run typecheck
npm run test:unit
npm run test:workflow
npm run build
npx playwright install chromium
npm run test:browser
```

The workflow suite uses Temporal's local test environment and actual HTTP endpoints, not a mocked workflow executor. It uses wall-clock time to validate the five-second deadline, starts both activities before either result completes, and checks cancellation acknowledgement. The first invocation may download a compatible Temporal CLI. To use an installed CLI, set the environment variable `TEMPORAL_CLI_PATH` to its executable path.

Browser tests start and stop their own compiled app and real Temporal service. They require Bash and a Temporal CLI in PATH (or `TEMPORAL_CLI_PATH`). If using a different browser executable, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. GitHub Actions runs the build and all test suites.

| Assignment scenario | Test location | Asserted result |
|---|---|---|
| A cheaper | Workflow | A wins |
| B cheaper | Workflow | B wins |
| Equal rates | Unit + workflow | A wins regardless of input order |
| A fails | Workflow | B wins; partial |
| Both fail | Workflow + browser | Typed failure / HTTP 502 |
| One empty | Workflow | Available supplier wins |
| Both empty | Unit + workflow + browser | No hotels found |
| Slow supplier (>5s) | Workflow | Activity canceled, other result returned |
| A fails twice before success | Workflow | Third attempt succeeds |
| User cancels mid-search | Workflow + HTTP + browser | Running workflow canceled, both activities acknowledge cancellation |

Additional tests cover calendar validation, completed stays, same-day check-in, same-day check-out rejection, the IST midnight boundary, stale quote invalidation on form edits, malformed or missing inputs, supplier HTTP responses, one empty/one unavailable, API-to-workflow integration and mobile layout. See `tests/`.

## Disposable hosted demo

The Dockerfile creates a single-container demo with a production-built frontend and API, internal mock suppliers and a real Temporal CLI development server. It does **not** expose Temporal to the internet. This is intentionally a short-lived assessment demo, not a production Temporal deployment.

```sh
docker build -t staycheck .
docker run --rm -p 3001:3001 staycheck
```

The included `render.yaml` Blueprint deploys the Docker web service on Render's free plan. The [live service](https://staycheck-hotel-comparator.onrender.com/) was verified on December 29, 2026, including its [health endpoint](https://staycheck-hotel-comparator.onrender.com/api/health), normal comparison, a timed-out supplier with partial results, third-attempt retry recovery, both suppliers unavailable, and the browser cancel action. Render completed the Docker image build and initial startup successfully. Free instances sleep when inactive; allow 50 seconds or longer for a cold wake-up. The Blueprint automatically syncs changes to the repository, so keep the plan set to free.

For real production, replace the development server with a managed/high-availability Temporal service, use a separate worker deployment, configure authentication/TLS, secure private supplier routes, add monitoring and implement per-client rate limits. See [Temporal's self-hosted guide](https://docs.temporal.io/self-hosted-guide).

## Assumptions and limitations

- USD totals for the whole stay, no tax, room-category matching, currency conversion, booking or live supplier data. The assignment asks for the cheapest returned result, so inventory is not deduplicated beyond deterministic tie-breaking.
- The demo uses a single booking calendar (Asia/Kolkata, IST); check-in must be today or later and check-out must be strictly later. Browser, API and mock endpoints share validation. This avoids browser/server timezone disagreements; a global production app would use each property's local booking calendar. Tests use dates relative to today so they remain reproducible.
- One empty response plus one unavailable response returns a partial no-result, not a definitive claim that no accommodation exists. When both suppliers are unavailable, the workflow fails explicitly.
- A five-second supplier budget starts when the workflow schedules its activities; startup delay and cancellation acknowledgement may add a small amount to total HTTP latency.
- HTTP disconnect cancellation assumes the reverse proxy propagates the disconnect. The workflow execution timeout still provides a bounded fallback.
- The demo stores no personal or booking information. It is unauthenticated with a simple 16-active-search capacity limit. This is not a substitute for production abuse prevention.
- Docker deployment was validated on Render's free tier. Temporal uses in-memory development persistence: searches may be interrupted by a restart or instance suspension. The full workflow cancellation acknowledgement was verified locally; hosted cancellation was checked at the browser UI because reverse-proxy disconnect propagation is environment-dependent.

**Development note:** This project was developed with AI assistance under candidate direction. The documented tests were executed against the actual implementation, including a real Temporal server and browser flows.

For development recovery see [WORKLOG](WORKLOG.md) and [HANDOVER](HANDOVER.md). For interview preparation see [technical notes](docs/INTERVIEW.md).
