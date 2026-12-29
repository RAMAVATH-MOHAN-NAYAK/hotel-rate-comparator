# Continue development

1. Read WORKLOG.md and README.md (when present). The original assignment is the hotel rate comparator described in WORKLOG.md. Do not substitute mock orchestration for Temporal.
2. Run `git status`, `git log -5 --oneline`, inspect the source and compare the remote branch if authorized. The recorded previous checkpoint hash is intentionally not the hash of the commit containing that text.
3. Install via `npm ci`; run `npm run typecheck`, `npm run test:unit`, `npm run test:workflow`, `npm run build` as available. Do not report unexecuted tests as passing.
4. Resume the first unchecked milestone and resolve critical bugs first. Update the worklog after meaningful verified changes; keep real incremental commits and push only to the confirmed owner.
5. Preserve explicit cancellation, bounded retries, parallel supplier retrieval, deterministic comparisons and partial failure behavior. No secrets or passwords belong in Git. Verify reviewer read access and applicable AI-use policy before submitting.
