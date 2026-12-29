# Technical review notes

## Explain the project in 60 seconds

The user enters city and stay dates. An Express endpoint validates the search and starts a Temporal workflow. The workflow schedules two supplier HTTP activities concurrently. Each has a five-second cancellable scope and up to three attempts. If one supplier fails, the other supplier can still produce a result. The workflow deterministically selects the cheapest returned hotel; the frontend displays the price, provider and both response outcomes. If the browser cancels the request, the API requests workflow cancellation and the activities stop their HTTP requests. This is tested using a real Temporal server and mock HTTP suppliers.

## Questions to be ready for

**Why Temporal instead of Promise.all in Express?** A plain Promise.all can run two requests concurrently but does not preserve durable workflow state or automatically handle bounded retries and cancellation. Temporal stores event history so the workflow can resume if a worker is interrupted. Promise.all still expresses concurrency inside the deterministic workflow.

**Why not fetch from the workflow itself?** Network responses and timing are nondeterministic. Activities isolate I/O and record their outcomes in workflow history. Replaying a workflow then reuses those outcomes instead of repeating network requests.

**Why not simply set start-to-close to five seconds?** That timeout is per activity attempt. Three attempts could consume much longer. The cancellation scope sets the full per-supplier budget including retries/queueing. Activity timeouts and heartbeats are defensive server-side limits.

**How does cancellation actually work?** Browser AbortController closes the request. Express detects an unfinished response close and calls handle.cancel(). The parent Temporal scope propagates cancellation. Activities heartbeat approximately every 200ms, receive cancellation from the service, forward the signal to fetch, and clear heartbeat timers. The mock endpoint clears its timer when the response closes. Waiting for acknowledgement avoids orphaned activity work.

**What happens when a supplier suddenly fails twice?** Temporal retries transient activity failures with a short exponential backoff. The mock activity's attempt metadata controls fault behavior: attempts 1 and 2 are 503, attempt 3 returns hotels. There is no global mutable retry counter.

**What happens if both fail?** The workflow throws a non-retryable application failure with status reports. The API translates it to 502. Empty inventory is different from a failure; both empty results are a valid 200/no-hotels response.

**What is the comparison complexity?** O(n + m) across the two lists, O(1) extra selection space beyond input/result objects. The comparator selects in one pass, and its tie rule does not depend on completion order.

**How would you scale this?** Use a real Temporal service, horizontal API instances, worker replicas on the same task queue, concurrency and rate limits aligned with supplier quotas, per-client authorization, metrics and tracing, backpressure, and caching only if rates have known freshness windows. Avoid public mock controls in the real product.

**What would you improve with more time?** Add a more robust asynchronous search/cancel API, authorization, stronger public-deployment observability, real supplier response normalization and currency/tax handling, replay tests for workflow version evolution, load testing and failure drills.

## Submission checklist

- [x] Source code and lockfile
- [x] README, environment template and run scripts
- [x] Requirements covered in executable unit, workflow, API and browser tests
- [x] Actual desktop/mobile screenshots
- [x] Build and local compiled application verified
- [x] Known limitations documented
- [x] Publish verified source milestones to intended private GitHub repository (no unrelated accounts)
- [x] Send requested reviewer invitation to kaushal@tripare.com (pending acceptance; standard collaborator access approved by candidate)
- [ ] Confirm reviewer accepted invitation
- [ ] Deploy the hosted demo, verify a happy path and one fault scenario remotely
- [x] Document AI-assisted implementation; candidate confirmed AI assistance was permitted
