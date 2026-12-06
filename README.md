# Interac Invoice Match

A stateless Cloudflare Worker MCP and HTTP API that suggests matches between a small business's invoice export and Interac e-Transfer deposit records. Matching uses amount, invoice identifiers found in payment references, and an adjustable date window. Ambiguous rows stay unmatched for human review.

- Free MCP tool: `preview_match` for one invoice and up to two deposits.
- Paid MCP/HTTP report: up to 100 invoices and 200 deposits for 0.04 USDC on Base through x402.
- Stripe Checkout option: CAD 0.50 per report when `STRIPE_SECRET_KEY` is configured. Configure that secret with a SaladFinder Stripe secret before advertising it as active.
- Manual payment options: see `/payments`; manual transfers are not automatically confirmed or credited.

The service processes submitted data in memory and does not store it. It does not connect to a bank, verify e-Transfers, or make accounting decisions. Review every suggested match. MIT licensed.

## Deploy

```sh
npm ci
npm test
npm run build
npx wrangler secret put STRIPE_SECRET_KEY # optional; SaladFinder key required
npx wrangler deploy
```

## API

`POST /v1/match` accepts JSON `{ "invoices": [{"invoice_id":"INV-204","amount":"125.00","date":"2026-11-30"}], "deposits": [{"reference":"e-transfer INV-204","amount":"125.00","date":"2026-12-01"}], "date_window_days": 5 }`. An unpaid request returns an x402 challenge. See `/example` and `/openapi.json`.
