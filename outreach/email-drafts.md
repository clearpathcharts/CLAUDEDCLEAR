# Partnership invitation emails (founder review)

**Status:** Draft only. Sending stays OFF until you approve this copy in the CEO Dashboard and flip the master enable toggle.

**Rules for this sequence (do not relax without counsel):**

- No investment solicitation of any kind
- No performance claims
- No financial advice
- No statements about regulatory status
- No claims about the recipient’s company beyond what appears in the CSV `Reason to contact` column
- Personalize only with Organization and a verified contact first name (if Contact is “No public contact found”, use a neutral greeting)
- Business addresses only; CAN-SPAM footer + one-click unsubscribe always appended by the sender

---

## Step 1 — Monday invitation

**Subject:** Partnership introduction from Clear Path Markets Science

**Body:**

```
{{greeting}}

I’m Rick Floyd, founder of Clear Path Markets Science Corp. (ClearPathTrader.com). I’m writing with a short partnership introduction.

Clear Path Markets Science builds educational market-charting and trader-workflow tools at clearpathtrader.com. We’re looking for a small number of B2B partners — data providers, brokers, educators, and related vendors — who may want to explore a practical collaboration (integration, co-marketing, or distribution).

I reached out to {{organization}} because of your public work in this space. If a conversation would be useful, reply to this email with a good time, or tell me who on your team handles partnerships.

If this isn’t relevant, you can unsubscribe in one click using the link below — we’ll stop immediately.

Thank you for your time.

Rick Floyd
Founder
Clear Path Markets Science Corp.
https://clearpathtrader.com
```

---

## Step 2 — Saturday follow-up

**Subject:** Quick follow-up — Clear Path Markets Science

**Body:**

```
{{greeting}}

A short follow-up to my note earlier this week about a possible partnership between Clear Path Markets Science (ClearPathTrader.com) and {{organization}}.

No need for a long reply — a yes, no, or a better contact on your team is plenty. If you’d rather not hear from us again, use the unsubscribe link below and we’ll remove you right away.

Thanks again,

Rick Floyd
Founder
Clear Path Markets Science Corp.
https://clearpathtrader.com
```

---

## Placeholders

| Token | Meaning |
|-------|---------|
| `{{greeting}}` | `Hi {FirstName},` when Contact has a real public name; otherwise `Hello,` |
| `{{organization}}` | Organization column from the prospect list |

The mailer appends the company postal address (`OUTREACH_POSTAL_ADDRESS`) and a working unsubscribe URL/header. Do not remove those requirements.
