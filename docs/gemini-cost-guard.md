# Gemini Cost Guard

Gemini is allowed only when the API key belongs to a Google Cloud project
with billing disabled. Each test or chat request checks the key's project
and its billing state before reserving a shared request slot. Failed checks
block the request. Billing checks do not change the project's billing settings.

## Server setup

1. Create a Google Cloud service account with permission
   `apikeys.keys.lookup` and `resourcemanager.projects.get` on the project
   owning the Gemini key. Enable the API Keys and Cloud Billing APIs as needed.
2. Put its JSON credential in the server-only environment variable
   `GCP_BILLING_CHECK_SERVICE_ACCOUNT_JSON` on the deployment. Never commit
   this credential or expose it to the browser. Restrict access to it.
3. In SignAI enable Gemini, save the Gemini API key, and press Test.
4. Keep billing unlinked on the Gemini project. If billing becomes active or
   the check fails, SignAI blocks Gemini. The check cannot prevent someone
   changing billing between verification and the request.

The shared limits in `public.ai_cost_guard` apply to both Gemini and
OpenRouter tests and chat requests. Default: 50 per day, 1,000 per month,
Asia/Bangkok time. An administrator can adjust daily_limit and monthly_limit
in the database. Failed requests count toward the limit.
