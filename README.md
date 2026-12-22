# SignAI Phase 3 v1.9.3 — Supabase Database Persistence

> Current checked-out release notes identify this repository as v1.9.3. See [V2.0_PLAN.md](./V2.0_PLAN.md) for the security/reliability work in progress. Do not treat the v2.0 work as a release until its verification gates pass.

ต่อยอดจาก v1.4.2 โดยเปลี่ยนหน้าหลักจาก Demo/Local data ไปอ่านและเขียน Supabase จริง

## เพิ่มใน v1.5
- Dashboard: จำนวน Customers / Conversations / Jobs / Learning จากฐานจริง
- Customers: เพิ่มลูกค้า, Customer Memory, สร้าง Conversation, สร้าง Job
- Inbox: โหลด Conversation + Messages จริง, บันทึก Admin message, Human Takeover / Resume AI
- Jobs: สร้างงาน, ดู Requirement progress, เปลี่ยน Job status
- Knowledge: เพิ่ม/Approve/Archive ใน Supabase
- Learning Center: อ่าน Candidate, บันทึก Admin answer, Approve → Knowledge
- ทุก API ตรวจ Supabase Auth ก่อนเข้าข้อมูล
- Test Chat ยังแยกจาก Production เพื่อไม่ให้ข้อมูลทดสอบปนลูกค้าจริง

## v2.0 implementation status

- [x] Added raw-body Meta SHA-256 signature verification; unsigned/invalid POSTs are denied.
- [x] Added role permission schema and RLS migration 008; no authenticated account gets data access until explicitly assigned a staff role.
- [x] Added a durable Facebook sync queue, atomic claim function, retry/backoff worker route, and external-message idempotency.
- [x] Added Node tests for valid/invalid webhook signatures.
- [ ] Database migration and direct RLS role tests remain unverified; the first Owner must be assigned explicitly with SQL.
- [ ] The sync worker requires a configured scheduler and has not been exercised against a mock or live Meta/Supabase service.
- [x] `npm run typecheck`, `npm test` (3 tests), and `npm run build` pass after restoring locked dependencies from the local npm cache.
- [x] Added ESLint CLI with the Next.js Core Web Vitals rules; `npm run lint` passes with 3 warnings in existing pages.
- [x] Upgraded Next.js to 16.5.3, the security-patched release selected by the upgrade tool; typecheck, tests, and production build pass.
- [x] Migrated `middleware.ts` to the Next.js 16 `proxy.ts` convention; local production build confirms the Proxy entrypoint.
- [x] Dashboard now shows real sales/receipts trend, channel conversation counts, follow-up queue, job workload by status, and today's AI activity in the existing SignAI visual style.
- [x] Jobs now has a Kanban board grouped into intake, quotation, preparation, production/installation, and closure; status changes use the existing job API.
- [x] Added one shared SignAI assistant with shared approved knowledge and per-channel default AI modes; auto-reply changes require confirmation.
- [ ] No live credentials, paid services, real customer data, or deployment were used.

## ใช้งาน
1. ใช้ Supabase เดิมที่ตั้งค่าและ Migration 001-003 ครบ 12/12 แล้ว
2. หากแตกเป็นโฟลเดอร์ใหม่ ให้กรอก Project URL + Publishable Key ใน Settings อีกครั้งหากสถานะไม่ Ready
3. Login ด้วย Admin เดิม
4. ไป Customers → เพิ่มลูกค้า → กด + Chat / + Job
5. ตรวจ Inbox และ Jobs แล้ว Restart โปรแกรมเพื่อยืนยันว่าข้อมูลยังอยู่

## หมายเหตุ
ไม่มี migration ใหม่ใน v1.5 ใช้ schema 001-003 เดิมได้เลย

## v1.6 Premium Light UI
- Premium white/light visual system based on the approved SignAI mockup direction.
- New navigation sidebar, dashboard cards/quick actions, and redesigned 3-column Inbox.
- Existing v1.5 Supabase persistence, Admin Auth, AI providers, Test Chat, Knowledge and Learning logic preserved.
- Responsive layout for narrower desktop/tablet/mobile widths.

## v1.8 — AI Modes + Observe First
- 3 modes only: Observe / Auto Reply / Human Only (Assist removed)
- New conversations default to **Observe**
- Observe: AI can extract requirements and detect learning opportunities, but sends no customer reply
- Auto Reply: analysis + customer reply (subject to existing guardrails)
- Human Only: no AI analysis and no AI reply
- Inbox mode selector added per conversation
- Migration `004_ai_modes.sql` adds persistent `conversations.ai_mode`

### Upgrade from v1.7.1
Open Settings → Supabase Setup Wizard → **Copy Migration SQL**, then run the new migration in Supabase SQL Editor. Existing AI-enabled conversations are intentionally converted to Observe for safety.


## v1.9.1 Business Analytics
- กราฟยอดขายเทียบเงินรับจริงย้อนหลัง 6 เดือนจาก finance_entries
- สรุปสถานะงานและ Conversion funnel จาก jobs จริง
- รายได้ตามประเภทงานจากรายการ sale ที่ผูกกับงาน
- NOVA Insights แบบ rule-based จากข้อมูลจริง (ไม่สร้างข้อมูลตัวอย่าง)
- Empty state เมื่อยังไม่มีข้อมูล
- ระบบสลิปยังไม่รวมในรุ่นนี้ตามแผน
