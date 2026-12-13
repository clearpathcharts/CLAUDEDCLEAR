# Partnership outreach list (CEO invite sequence)

B2B partner / vendor / education / broker prospects loaded from the founder’s public-source CSV.

## Files

| File | Purpose |
|------|---------|
| `prospects.json` | Canonical list + schema. Includes excluded investor rows (`excluded: "investor"`) so they are never emailed. |
| `prospects-eligible.csv` | Eligible-only view for human review. |
| `email-drafts.md` | Step 1 + step 2 copy. Founder reviews/edits here before enabling sends. |

## Counts (at import)

- Source rows: 135
- Eligible (deduped, with business email, not investor): 126
- Excluded investors / accelerators / venture funds: 7
- Skipped (no usable business email): 2 (Marketstack email was `unavailable`, Nasdaq Data Link blank)

## Investor exclusion (non-negotiable)

Rows tagged investor or whose organization is an investor, venture fund, or accelerator are marked `excluded: "investor"` and **must never** be emailed. Investor-relations material was removed pending securities-lawyer review. Named exclusions include Plaid Accelerate, TTV Capital, FinTech Collective, Tenity, Wings Capital Ventures, Castle Creek Launchpad, and Velocity Capital Fintech Ventures.

## Sending

Sending is **disabled by default**. The GitHub Actions cron (Monday + Saturday 09:00 America/Los_Angeles) calls a secured server endpoint; the job dry-runs until the founder turns sending on in the CEO Dashboard after approving the drafts.

This is not legal advice. Have counsel review outreach copy before enabling live sends.
