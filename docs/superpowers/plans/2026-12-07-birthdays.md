# Birthdays — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** The shop sees whose birthday it is: "วันเกิดวันนี้" in the bell/alerts, a "ลูกค้าเกิดเดือนนี้" card on the Dashboard, and a 🎂 badge next to the customer's name when serving.

**Architecture:** Pure `birthdayFlags(dob, today)` + `todayInBangkok(now)` in `server/src/lib/birthday.js`; `birthdaysThisMonth(db, today)` + `GET /customers/birthdays` (staff); flags added to `/tables`, `sessionDetail`, customer profile. UI: `BirthdayTag` (web + mobile), Dashboard card, alerts section, bell count.

**Spec:** `docs/superpowers/specs/2026-12-07-ux-fixes-and-salon-features-design.md` — work item 5.

## Global Constraints
- Month/day in Asia/Bangkok. No read state: today's birthdays drop off the next day. No automatic discounts or messages to customers (non-goal).
- Badge copy: `🎂 วันเกิดวันนี้` (today) / `🎂 เดือนเกิด` (this month). Section `วันเกิดวันนี้`, card `ลูกค้าเกิดเดือนนี้`.
- Ruling: Feb 29 birthdays show on Feb 28 in non-leap years. "This week" = today … today+6 (same month list).
- Tests on live Neon: read-only or BEGIN … ROLLBACK. No push. Branch `feat/birthdays`, tag `backup/before-birthdays`.

## Review Focus
1. Server clock in UTC near midnight → "today" still Bangkok's date. (test `todayInBangkok`)
2. Feb 29 birthday in 2027 → today on Feb 28. (test)
3. `GET /customers/birthdays` must not be captured by `/customers/:id`. (route test 200)
4. Customer without dob → no badge, not listed. (test)
5. Bell badge = unread stock alerts + today's birthdays; 0 birthdays leaves the old count. (browser check)

### Task 1: Server
- [ ] RED `server/test/birthday.test.js`: flags (today, later this month + this_week, next week, other month, null, Feb 29 leap/non-leap), `todayInBangkok`, `birthdaysThisMonth` in rollback tx (inserted customers today / +3 days / other month / no dob → sorted by day, flags right), route 200 array + 401.
- [ ] GREEN; flags on `/tables`, `sessionDetail`, profile; commit.

### Task 2: Web + mobile UI
- [ ] `BirthdayTag({ today, month })` web/mobile; badge on Session, CustomerProfile, Tables (web) and session, customer/[id], tables (mobile).
- [ ] Dashboard card; Alerts "วันเกิดวันนี้" section (web + mobile); bell counts (web Layout, mobile tabs).
- [ ] build + mcheck + browser check (mock birthdays response for "today"); commit.

### Task 3: Docs + merge (CHANGES 14, BACKUPS 10, squash to local main, no push)
