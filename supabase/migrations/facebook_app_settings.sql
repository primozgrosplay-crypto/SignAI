create table if not exists public.app_settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;

-- ไม่มี policy สำหรับ browser: ตารางนี้ตั้งใจให้ server/service-role อ่านเขียนเท่านั้น
