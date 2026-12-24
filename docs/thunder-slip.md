# Thunder slip verification

Thunder is disabled by default. SignAI does not create an account, start a trial, or call Thunder when saving settings.

## Setup

Apply migrations 011_slip_verification.sql and 012_slip_provider_settings.sql in Supabase after the earlier migrations. The Settings page Copy SQL action includes both. Configure SUPABASE_SERVICE_ROLE_KEY on the server only. Never expose it in the browser.

In Settings, open Thunder · ตรวจสลิปอัตโนมัติ. Enter your Thunder API key and save with verification disabled until you are ready. Register the receiving account with Thunder separately. The key is stored in a restricted Supabase table accessible to the service role; only a masked suffix is returned to the settings page.

Enable verification and save to allow staff with finance.write to submit slips from the online Slips page. Requests may consume provider quota. The page accepts JPEG, PNG or WebP up to 4 MB and an expected amount. Recording a finance payment remains separate.

## Facebook Inbox

Enable the separate Inbox option only when ready. Eligible incoming Facebook images are queued. Schedule POST requests to /api/facebook/sync-worker with the existing FACEBOOK_SYNC_SECRET bearer token. The worker processes one queued image per invocation and checks for a Thai QR candidate locally before contacting Thunder.

Incoming chat has no reliable expected amount. Results remain in review until staff confirm the expected amount. Check the bank before resubmitting after a timeout.