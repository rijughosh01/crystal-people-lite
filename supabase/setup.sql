-- Crystal People (Lite) — Supabase Database Schema & Seed Data
-- Run this entire script in the Supabase SQL Editor (Dashboard -> SQL Editor -> New Query).

-- 1. Team Members table (2 Managers + 20 Employees)
CREATE TABLE IF NOT EXISTS public.team_members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('manager', 'employee')),
  title TEXT NOT NULL,
  department TEXT NOT NULL,
  avatar_initials TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Monthly Reviews table (one row per employee per monthly check-in)
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id TEXT NOT NULL REFERENCES public.team_members(id) ON DELETE CASCADE,
  manager_id TEXT NOT NULL REFERENCES public.team_members(id),
  review_month TEXT NOT NULL CHECK (review_month ~ '^\d{4}-\d{2}$'),
  output_quality SMALLINT NOT NULL CHECK (output_quality BETWEEN 1 AND 5),
  attendance SMALLINT NOT NULL CHECK (attendance BETWEEN 1 AND 5),
  teamwork SMALLINT NOT NULL CHECK (teamwork BETWEEN 1 AND 5),
  overall_score NUMERIC(3,2) GENERATED ALWAYS AS (
    ROUND(((output_quality + attendance + teamwork)::NUMERIC / 3.0), 2)
  ) STORED,
  comment TEXT NOT NULL,
  ai_consistency_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (employee_id, review_month)
);

-- Helpful indexes for timeline & monthly lookup queries
CREATE INDEX IF NOT EXISTS idx_reviews_employee_month
  ON public.reviews (employee_id, review_month DESC);

CREATE INDEX IF NOT EXISTS idx_reviews_month
  ON public.reviews (review_month);

-- Auto-update updated_at timestamp on row modification
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_reviews_updated_at ON public.reviews;
CREATE TRIGGER trg_reviews_updated_at
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Enable RLS with open prototype policies (for hardcoded demo login without Supabase Auth).
-- Note: In production, replace with Supabase Auth and scope policies to auth.uid().
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow prototype read team_members" ON public.team_members;
CREATE POLICY "Allow prototype read team_members"
  ON public.team_members FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow prototype read reviews" ON public.reviews;
CREATE POLICY "Allow prototype read reviews"
  ON public.reviews FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow prototype insert reviews" ON public.reviews;
CREATE POLICY "Allow prototype insert reviews"
  ON public.reviews FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow prototype update reviews" ON public.reviews;
CREATE POLICY "Allow prototype update reviews"
  ON public.reviews FOR UPDATE
  USING (true)
  WITH CHECK (true);

-- 3. Seed 2 Managers + 20 Employees
INSERT INTO public.team_members (id, name, email, role, title, department, avatar_initials) VALUES
  ('mgr-01', 'Aarav Kapoor', 'aarav.kapoor@crystalgroup.in', 'manager', 'Engineering & Delivery Manager', 'Management', 'AK'),
  ('mgr-02', 'Meera Iyer', 'meera.iyer@crystalgroup.in', 'manager', 'Operations & People Lead', 'Management', 'MI'),
  ('emp-01', 'Ananya Rao', 'ananya.rao@crystalgroup.in', 'employee', 'Senior Frontend Engineer', 'Engineering', 'AR'),
  ('emp-02', 'Devansh Kulkarni', 'devansh.kulkarni@crystalgroup.in', 'employee', 'Backend Engineer', 'Engineering', 'DK'),
  ('emp-03', 'Karan Malhotra', 'karan.malhotra@crystalgroup.in', 'employee', 'Full-Stack Developer', 'Engineering', 'KM'),
  ('emp-04', 'Ritik Joshi', 'ritik.joshi@crystalgroup.in', 'employee', 'Junior Software Engineer', 'Engineering', 'RJ'),
  ('emp-05', 'Sana Sheikh', 'sana.sheikh@crystalgroup.in', 'employee', 'Product Designer', 'Product & Design', 'SS'),
  ('emp-06', 'Neha Verma', 'neha.verma@crystalgroup.in', 'employee', 'UX Researcher', 'Product & Design', 'NV'),
  ('emp-07', 'Siddharth Menon', 'siddharth.menon@crystalgroup.in', 'employee', 'Product Analyst', 'Product & Design', 'SM'),
  ('emp-08', 'Pooja Nair', 'pooja.nair@crystalgroup.in', 'employee', 'Operations Coordinator', 'Operations', 'PN'),
  ('emp-09', 'Tarun Bansal', 'tarun.bansal@crystalgroup.in', 'employee', 'Supply Chain Executive', 'Operations', 'TB'),
  ('emp-10', 'Ishita Sengupta', 'ishita.sengupta@crystalgroup.in', 'employee', 'Operations Specialist', 'Operations', 'IS'),
  ('emp-11', 'Vikramaditya Das', 'vikram.das@crystalgroup.in', 'employee', 'QA Automation Engineer', 'QA & Data', 'VD'),
  ('emp-12', 'Riya Chatterjee', 'riya.chatterjee@crystalgroup.in', 'employee', 'Data Analyst', 'QA & Data', 'RC'),
  ('emp-13', 'Aditya Deshmukh', 'aditya.deshmukh@crystalgroup.in', 'employee', 'Manual QA Lead', 'QA & Data', 'AD'),
  ('emp-14', 'Kavya Krishnan', 'kavya.krishnan@crystalgroup.in', 'employee', 'Customer Success Lead', 'Customer Success', 'KK'),
  ('emp-15', 'Harshvardhan Tiwari', 'harsh.tiwari@crystalgroup.in', 'employee', 'Client Onboarding Specialist', 'Customer Success', 'HT'),
  ('emp-16', 'Nandini Reddy', 'nandini.reddy@crystalgroup.in', 'employee', 'Account Executive', 'Customer Success', 'NR'),
  ('emp-17', 'Pranav Kulkarni', 'pranav.kulkarni@crystalgroup.in', 'employee', 'DevOps Engineer', 'Engineering', 'PK'),
  ('emp-18', 'Shruti Agarwal', 'shruti.agarwal@crystalgroup.in', 'employee', 'Technical Support Engineer', 'Customer Success', 'SA'),
  ('emp-19', 'Manish Choudhary', 'manish.choudhary@crystalgroup.in', 'employee', 'Logistics Planner', 'Operations', 'MC'),
  ('emp-20', 'Tanvi Gokhale', 'tanvi.gokhale@crystalgroup.in', 'employee', 'BI & Reporting Engineer', 'QA & Data', 'TG')
ON CONFLICT (id) DO NOTHING;

-- 4. Seed 3+ Months of Historical Reviews (Sep, Oct, Nov 2026 complete + 12/20 for Dec 2026)
INSERT INTO public.reviews (employee_id, manager_id, review_month, output_quality, attendance, teamwork, comment, created_at) VALUES
  -- September 2026 (all 20)
  ('emp-01', 'mgr-01', '2026-09', 5, 5, 4, 'Led the checkout redesign ahead of schedule with zero regressions and mentored two junior devs on React state patterns.', '2026-09-29T11:30:00Z'),
  ('emp-02', 'mgr-01', '2026-09', 4, 5, 4, 'Delivered the invoice webhook service reliably and documented all failure-retry edge cases clearly.', '2026-09-29T12:00:00Z'),
  ('emp-03', 'mgr-01', '2026-09', 3, 3, 2, 'Completed assigned sprint tickets, though PR handoffs were late twice and async Slack updates were sparse.', '2026-09-29T14:15:00Z'),
  ('emp-04', 'mgr-01', '2026-09', 4, 4, 3, 'Good velocity on the notifications microservice; needed extra review cycles on SQL indexing and test coverage.', '2026-09-29T15:00:00Z'),
  ('emp-05', 'mgr-01', '2026-09', 5, 4, 5, 'Created cohesive Figma design tokens that cut frontend handoff time across three squads.', '2026-09-29T16:10:00Z'),
  ('emp-06', 'mgr-02', '2026-09', 4, 2, 4, 'Synthesized 14 customer interviews into clear journey maps, but missed two morning standups without prior notice.', '2026-09-29T16:40:00Z'),
  ('emp-07', 'mgr-02', '2026-09', 4, 4, 4, 'Built clean funnel attribution dashboards for Q3 campaign review and answered stakeholder queries promptly.', '2026-09-29T17:00:00Z'),
  ('emp-08', 'mgr-02', '2026-09', 3, 3, 3, 'Handled routine vendor onboarding on time, though escalation tracking sheet was inconsistently updated.', '2026-09-30T09:30:00Z'),
  ('emp-09', 'mgr-02', '2026-09', 4, 3, 4, 'Negotiated faster dispatch SLAs with two regional carriers; arrived late to Monday ops syncs twice.', '2026-09-30T10:15:00Z'),
  ('emp-10', 'mgr-02', '2026-09', 4, 5, 4, 'Zero missed shifts and accurate weekly inventory reconciliation across all warehouse zones.', '2026-09-30T11:00:00Z'),
  ('emp-11', 'mgr-01', '2026-09', 5, 4, 4, 'Expanded Playwright smoke suite to 45 critical flows, catching a payment regression before release.', '2026-09-30T11:45:00Z'),
  ('emp-12', 'mgr-01', '2026-09', 4, 5, 4, 'Automated weekly retention cohorts in SQL, saving Operations roughly 4 hours each Monday.', '2026-09-30T12:20:00Z'),
  ('emp-13', 'mgr-01', '2026-09', 3, 4, 4, 'Thorough exploratory testing on mobile viewports; bug reproduction steps can be slightly more concise.', '2026-09-30T13:10:00Z'),
  ('emp-14', 'mgr-02', '2026-09', 5, 5, 5, 'Maintained 98% CSAT across enterprise renewals and ran seamless quarterly business reviews.', '2026-09-30T14:00:00Z'),
  ('emp-15', 'mgr-02', '2026-09', 4, 4, 4, 'Onboarded 6 new client teams smoothly with clear training playbooks.', '2026-09-30T14:40:00Z'),
  ('emp-16', 'mgr-02', '2026-09', 4, 4, 3, 'Closed expansion renewals on target; CRM notes need faster same-day updates for Support handoffs.', '2026-09-30T15:20:00Z'),
  ('emp-17', 'mgr-01', '2026-09', 4, 5, 4, 'Reduced CI pipeline runtime by 32% through Docker layer caching and zero-downtime staging deploys.', '2026-09-30T16:00:00Z'),
  ('emp-18', 'mgr-02', '2026-09', 4, 4, 5, 'Resolved 92% of Tier-2 tickets within SLA and partnered closely with Engineering on log diagnostics.', '2026-09-30T16:30:00Z'),
  ('emp-19', 'mgr-02', '2026-09', 3, 4, 3, 'Solid route scheduling overall; two late manifest updates caused minor warehouse pickup delays.', '2026-09-30T17:10:00Z'),
  ('emp-20', 'mgr-01', '2026-09', 4, 4, 4, 'Delivered monthly executive KPI pack with accurate variance breakdowns and clean visual hierarchy.', '2026-09-30T17:45:00Z'),

  -- October 2026 (all 20)
  ('emp-01', 'mgr-01', '2026-10', 5, 5, 5, 'Shipped the accessibility overhaul across core tables and actively unblocked teammates during crunch week.', '2026-10-30T10:15:00Z'),
  ('emp-02', 'mgr-01', '2026-10', 5, 5, 4, 'Optimized batch export queries cutting P95 latency from 1.8s to 240ms with solid load-test benchmarks.', '2026-10-30T10:50:00Z'),
  ('emp-03', 'mgr-01', '2026-10', 4, 4, 3, 'Noticeable improvement in PR turnaround and started posting daily progress notes before EOD.', '2026-10-30T11:30:00Z'),
  ('emp-04', 'mgr-01', '2026-10', 3, 3, 2, 'Missed two sprint commitments on the billing sync task and struggled to ask for help early when blocked.', '2026-10-30T12:15:00Z'),
  ('emp-05', 'mgr-01', '2026-10', 5, 5, 5, 'Validated new onboarding flow via usability testing, lifting completion by 14% in staging pilots.', '2026-10-30T13:00:00Z'),
  ('emp-06', 'mgr-02', '2026-10', 4, 4, 4, 'Attendance stabilized completely this month and her research readout directly shaped the Q4 roadmap.', '2026-10-30T13:45:00Z'),
  ('emp-07', 'mgr-02', '2026-10', 4, 5, 4, 'Consistent tracking hygiene and proactive anomaly alerts when signup conversion dipped mid-month.', '2026-10-30T14:20:00Z'),
  ('emp-08', 'mgr-02', '2026-10', 2, 3, 2, 'Three vendor invoice reconciliations contained mismatched tax codes and cross-team follow-ups slipped.', '2026-10-30T15:00:00Z'),
  ('emp-09', 'mgr-02', '2026-10', 3, 2, 3, 'Unplanned late logins three mornings this month impacted morning dispatch standups; delivery plans stayed accurate.', '2026-10-30T15:30:00Z'),
  ('emp-10', 'mgr-02', '2026-10', 5, 5, 4, 'Standardized the stock audit checklist, reducing monthly variance count errors to zero.', '2026-10-30T16:10:00Z'),
  ('emp-11', 'mgr-01', '2026-10', 5, 5, 5, 'Built automated API contract tests in CI and paired with Backend to fix flaky test fixtures.', '2026-10-30T16:40:00Z'),
  ('emp-12', 'mgr-01', '2026-10', 4, 4, 5, 'Partnered with Customer Success to build churn-risk scoring alerts two weeks ahead of schedule.', '2026-10-30T17:10:00Z'),
  ('emp-13', 'mgr-01', '2026-10', 4, 4, 4, 'Crisp regression sign-offs for v2.4 release and clearer Jira reproduction templates.', '2026-10-30T17:40:00Z'),
  ('emp-14', 'mgr-02', '2026-10', 5, 5, 5, 'Secured three multi-year renewals and coached Harshvardhan on executive escalation handling.', '2026-10-31T09:30:00Z'),
  ('emp-15', 'mgr-02', '2026-10', 4, 5, 4, 'Zero onboarding delays across 8 new accounts and received positive feedback from client admins.', '2026-10-31T10:15:00Z'),
  ('emp-16', 'mgr-02', '2026-10', 4, 4, 4, 'Strong renewal conversion and much better same-day CRM logging compared to September.', '2026-10-31T11:00:00Z'),
  ('emp-17', 'mgr-01', '2026-10', 5, 5, 4, 'Implemented automated DB backup verification and zero-incident production TLS rotation.', '2026-10-31T11:45:00Z'),
  ('emp-18', 'mgr-02', '2026-10', 4, 5, 5, 'Maintained fastest first-response time on the support desk and wrote 6 helpful internal KB articles.', '2026-10-31T12:30:00Z'),
  ('emp-19', 'mgr-02', '2026-10', 4, 4, 4, 'Eliminated manifest delays by moving cutoff prep 90 minutes earlier; smooth coordination with carriers.', '2026-10-31T13:15:00Z'),
  ('emp-20', 'mgr-01', '2026-10', 5, 4, 4, 'Refactored warehouse BI views so finance reconciliations run in 3 minutes instead of 25.', '2026-10-31T14:00:00Z'),

  -- November 2026 (all 20)
  ('emp-01', 'mgr-01', '2026-11', 5, 5, 5, 'Architected the modular dashboard kit and led a well-received brown-bag session on performance profiling.', '2026-11-29T10:30:00Z'),
  ('emp-02', 'mgr-01', '2026-11', 5, 4, 5, 'Shipped idempotent payment retries cleanly and stepped in during on-call to resolve a Redis spike.', '2026-11-29T11:10:00Z'),
  ('emp-03', 'mgr-01', '2026-11', 4, 5, 4, 'Consistent high-quality PRs all month, proactively paired with QA on edge cases, and never missed standup.', '2026-11-29T11:50:00Z'),
  ('emp-04', 'mgr-01', '2026-11', 2, 2, 2, 'Two production bugs traced back to skipped unit tests, plus three unannounced late arrivals to morning standup.', '2026-11-29T12:30:00Z'),
  ('emp-05', 'mgr-01', '2026-11', 5, 5, 5, 'Delivered mobile-responsive templates ahead of sprint freeze and collaborated seamlessly with Frontend.', '2026-11-29T13:15:00Z'),
  ('emp-06', 'mgr-02', '2026-11', 5, 4, 5, 'Led multi-persona interview synthesis with strong stakeholder alignment and punctual check-ins.', '2026-11-29T14:00:00Z'),
  ('emp-07', 'mgr-02', '2026-11', 4, 5, 4, 'Dependable sprint analytics and crisp A/B test readouts for the pricing experiment.', '2026-11-29T14:35:00Z'),
  ('emp-08', 'mgr-02', '2026-11', 2, 3, 2, 'Escalation tracker fell behind again during peak week and two partner handoffs lacked owner sign-off.', '2026-11-29T15:15:00Z'),
  ('emp-09', 'mgr-02', '2026-11', 3, 2, 3, 'Carrier negotiations were solid, but recurring late morning arrivals disrupted warehouse dispatch handoffs.', '2026-11-29T15:50:00Z'),
  ('emp-10', 'mgr-02', '2026-11', 5, 5, 5, 'Trained two new coordinators on the audit workflow while maintaining 100% inventory accuracy.', '2026-11-29T16:25:00Z'),
  ('emp-11', 'mgr-01', '2026-11', 5, 5, 4, 'Cut flaky test failures from 9% to under 1% across CI runs.', '2026-11-29T17:00:00Z'),
  ('emp-12', 'mgr-01', '2026-11', 5, 5, 5, 'Churn dashboard directly helped Customer Success save two at-risk mid-market accounts.', '2026-11-30T09:45:00Z'),
  ('emp-13', 'mgr-01', '2026-11', 4, 4, 4, 'Zero escaped critical defects in the November release; reliable cross-browser test coverage.', '2026-11-30T10:30:00Z'),
  ('emp-14', 'mgr-02', '2026-11', 5, 5, 5, 'Exceeded Q4 retention targets early and shared repeatable QBR templates across the CS team.', '2026-11-30T11:15:00Z'),
  ('emp-15', 'mgr-02', '2026-11', 4, 4, 5, 'Stepped up to cover an urgent client migration while keeping his own onboarding queue green.', '2026-11-30T12:00:00Z'),
  ('emp-16', 'mgr-02', '2026-11', 3, 4, 4, 'Steady renewal execution; missed one mid-month pipeline forecast deadline due to late data entry.', '2026-11-30T12:45:00Z'),
  ('emp-17', 'mgr-01', '2026-11', 5, 5, 5, 'Zero-downtime database upgrade completed on weekend maintenance window with clear runbooks.', '2026-11-30T13:30:00Z'),
  ('emp-18', 'mgr-02', '2026-11', 4, 5, 5, 'Maintained 96% customer satisfaction during holiday ticket spike and stayed calm under pressure.', '2026-11-30T14:15:00Z'),
  ('emp-19', 'mgr-02', '2026-11', 4, 4, 4, 'Smooth festival peak logistics planning with zero SLA breaches across Tier-1 hubs.', '2026-11-30T15:00:00Z'),
  ('emp-20', 'mgr-01', '2026-11', 5, 5, 4, 'Built automated anomaly alerts for finance metrics and documented all lineage tables.', '2026-11-30T15:45:00Z'),

  -- December 2026 (12 of 20 completed; 8 pending review so HR Q&A & Manager queue feel alive!)
  ('emp-01', 'mgr-01', '2026-12', 5, 5, 5, 'Wrapped Q4 frontend performance sprint early, dropping bundle size by 18% and reviewing 14 team PRs.', '2026-12-06T11:00:00Z'),
  ('emp-02', 'mgr-01', '2026-12', 5, 5, 4, 'Hardened rate limiting and API error observability ahead of year-end traffic.', '2026-12-06T11:30:00Z'),
  ('emp-03', 'mgr-01', '2026-12', 5, 5, 4, 'Strong turnaround since September—independently delivered the audit log export with thorough tests.', '2026-12-06T12:15:00Z'),
  ('emp-04', 'mgr-01', '2026-12', 2, 3, 2, 'Still struggling with PR quality and missed code review feedback on the permissions fix; weekly pairing plan started.', '2026-12-06T14:00:00Z'),
  ('emp-05', 'mgr-01', '2026-12', 5, 5, 5, 'Completed Crystal People UI system polish and ran design QA directly alongside engineering.', '2026-12-06T15:10:00Z'),
  ('emp-07', 'mgr-02', '2026-12', 4, 5, 4, 'Delivered Q4 cohort retention deck cleanly on schedule.', '2026-12-07T10:20:00Z'),
  ('emp-08', 'mgr-02', '2026-12', 3, 3, 2, 'Vendor invoice accuracy improved slightly, though cross-team Slack handoffs still require reminders.', '2026-12-07T11:15:00Z'),
  ('emp-10', 'mgr-02', '2026-12', 5, 5, 5, 'Exemplary year-end audit prep and proactive support for regional warehouse leads.', '2026-12-07T12:30:00Z'),
  ('emp-11', 'mgr-01', '2026-12', 5, 5, 5, 'Zero regression escapes in December release and mentored QA interns on Playwright selectors.', '2026-12-07T14:40:00Z'),
  ('emp-14', 'mgr-02', '2026-12', 5, 5, 5, 'Closed Q4 with 100% enterprise renewal retention and strong customer advocacy scores.', '2026-12-07T16:00:00Z'),
  ('emp-17', 'mgr-01', '2026-12', 5, 5, 5, 'Automated staging preview environments, cutting release verification time in half.', '2026-12-08T09:45:00Z'),
  ('emp-18', 'mgr-02', '2026-12', 4, 5, 5, 'Fast, empathetic customer escalations and crisp bug triage notes for engineering.', '2026-12-08T10:30:00Z')
ON CONFLICT (employee_id, review_month) DO NOTHING;
