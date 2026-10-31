# SignAI Phase 3 v1.5 — Supabase Database Persistence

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
