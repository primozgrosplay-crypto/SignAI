-- Mark full-history scans separately from the older 200-conversation jobs.
alter table public.facebook_sync_jobs add column if not exists full_history boolean not null default false;
notify pgrst, 'reload schema';
