# Continue development

1. Read WORKLOG.md and README.md. The original assignment is the hotel rate comparator described in WORKLOG.md. Do not substitute mock orchestration for Temporal.
2. Run `git status`, `git log -5 --oneline`, inspect the source and compare the remote branch if authorized. The recorded previous checkpoint hash is intentionally not the hash of the commit containing that text.
3. Install via `npm ci`; run `npm run typecheck`, `npm run test:unit`, `npm run test:workflow`, `npm run build` as available. Do not report unexecuted tests as passing.
4. Resume the first unchecked milestone and resolve critical bugs first. Update the worklog after meaningful verified changes; keep real incremental commits and push only to the confirmed owner.
5. Preserve explicit cancellation, bounded retries, parallel supplier retrieval, deterministic comparisons and partial failure behavior. No secrets or passwords belong in Git. Verify reviewer read access and applicable AI-use policy before submitting.
6. If remote authorization is still unavailable, recover from the Git bundle: `git clone hotel-rate-comparator.bundle hotel-rate-comparator`. It contains the actual local commit history. Set a new origin for the intended owner only after verifying account access. Do not regenerate or backdate commits. Deployment is blocked until a backend hosting account is authorized; use the Dockerfile and Render blueprint, verify the deployed URL against real searches, then update README and worklog.
