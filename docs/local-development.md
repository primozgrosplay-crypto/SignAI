# Local development

SignAI can use a separate local Supabase stack. This does not change the cloud project or upload data.

## One-time prerequisites

Install Node.js and project dependencies, Docker Desktop and the Supabase CLI. Starting Supabase for the first time downloads container images. Install and cache these while connected. Subsequent development can run without internet as long as the images and dependencies remain installed.

## Start

From PowerShell in the SignAI folder:

```powershell
.\scripts\local-dev.ps1 -CreateOwner
```

The first run prompts for a local owner email and password. This creates a local Auth user and assigns the owner role. Do not use a production password. The app starts at http://localhost:3101. Log in and select the local database mode to use the local database.

For later sessions:

```powershell
.\scripts\local-dev.ps1
```

Stop the app with Ctrl+C, then stop the local stack with:

```powershell
.\scripts\local-dev.ps1 -Stop
```

The CLI stores local database volumes in Docker. Stopping preserves them. The script stages numbered project migrations in the ignored .signai-local directory and applies pending migrations. Previously staged migrations must not be edited; add a new numbered migration instead. Local keys are passed to the child process and are never written to the repository.

Facebook, Thunder and cloud AI require an internet connection and their own credentials. Use sample data and local flows while disconnected. Never copy production credentials into the local environment. When ready, review and apply the numbered SQL migrations to the intended Supabase Cloud project, configure its Vercel environment variables and deploy. Local records are not uploaded automatically.