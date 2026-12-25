# Offline preview

Run the app on this computer without Docker, Supabase Cloud or Vercel.

```powershell
.\scripts\offline-preview.ps1
```

Open http://127.0.0.1:3101. Stop with Ctrl+C. Node.js and the project dependencies must already be installed. Install dependencies with npm.cmd ci while connected if needed.

The preview uses built-in example data for business pages. Business writes and external integrations are disabled. Test Chat's local test store is isolated in .signai-preview. Changes to UI and code appear during development. To test persistent business workflows, a local database adapter would need to be added.

The SQL schema lives in supabase/migrations. Review and apply the numbered migrations to the intended Supabase project when ready, then configure and deploy to Vercel. The preview never uploads data.