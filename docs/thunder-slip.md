# Thunder slip verification

The integration is disabled by default. No Thunder account, API key, or trial is created by SignAI.

## Prepare the database

Apply `supabase/migrations/011_slip_verification.sql` after migrations 001 through 009. The migration uses the finance permissions from 008. Staff need `finance.read` to view results and `finance.write` to submit or confirm them.

## Enable when ready

Create a Thunder account and register the receiving bank account with Thunder. Set these variables on the server only, then restart or redeploy SignAI.

```dotenv
THUNDER_SLIP_ENABLED=false
THUNDER_SLIP_AUTO_INBOX=false
THUNDER_API_KEY=
```

Set `THUNDER_API_KEY` to the issued key and `THUNDER_SLIP_ENABLED=true` when ready to send slips to Thunder. Never put the key in a public environment variable or commit it to Git.

The online Slips page accepts a JPEG, PNG, or WebP image up to 4 MB and an expected amount. Thunder checks the receiver against registered accounts and checks for duplicates. SignAI also enforces a unique bank reference. Results are stored in the database. Recording a finance payment remains a separate action.

## Facebook Inbox

Set `THUNDER_SLIP_AUTO_INBOX=true` only if you want incoming Facebook images with a Thai QR candidate sent to Thunder. The webhook queues eligible image URLs. The existing authenticated Facebook sync worker processes one queued image per invocation. Schedule regular POST requests to `/api/facebook/sync-worker` with the existing `FACEBOOK_SYNC_SECRET` bearer token. The worker reads QR codes locally before sending a candidate to Thunder.

An incoming chat has no reliable expected amount. Results remain in review until a staff member enters the expected amount and confirms it matches. Failed image processing appears in the Slips page for follow-up. A timeout can leave a verification in progress; check the bank before resubmitting. Provider requests may consume quota.

## References

- https://document.thunder.in.th/en/v2/verify/bank/image
- https://document.thunder.in.th/en/v2/

