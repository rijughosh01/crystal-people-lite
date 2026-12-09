# Crystal People (Lite)

A lightweight monthly performance check-in portal built for **Crystal Group's 20-employee team**, using **Next.js (App Router)**, **Tailwind CSS**, **Supabase**, and **Google Gemini API**.

- **Live Hosted App:** https://crystal-people-lite-phi.vercel.app/
- **GitHub Repository:** https://github.com/rijughosh01/crystal-people-lite

---

## Key Capabilities

### 1. Hardcoded Role-Based Access (`LoginView`)
- **Manager role** (2 seeded managers: *Aarav Kapoor*, *Meera Iyer*): Access the full 20-employee roster, score monthly check-ins, inspect 3-month histories, and query team status in plain English.
- **Employee role** (all 20 seeded employees): View personal monthly scores, dimension breakdowns, trajectory chart, AI trend summary, and manager feedback in a clean chronological timeline.

### 2. Manager Dashboard
- **Monthly Check-In Cycle Tracking**: Filter the 20-person roster by `All`, `Pending`, `Reviewed`, or `Needs Support (< 3.0)` and by department.
- **3-Dimension Scoring (1–5)**: Rate **Output Quality**, **Attendance**, and **Teamwork**, with live overall score calculation and written feedback persisted to Supabase (`reviews` table, one row per employee per month).
- **Employee Drill-Down**: Inspect any employee's 3+ month history and AI summary before writing the current month's feedback.

### 3. Employee Dashboard
- **Performance Snapshot**: Averages across Output Quality, Attendance, and Teamwork alongside a responsive SVG monthly score trajectory chart.
- **Clean Check-In Timeline**: Chronological cards showing review month, submission timestamp, reviewer name, dimension scores, and manager comments.

### 4. Meaningful AI Integration (Google Gemini API)
All AI calls run server-side via Next.js Route Handlers (`/api/ai/*`) using `@google/genai` (`gemini-3.5-flash-lite` by default) with structured JSON outputs:

1. **Feedback Consistency & Specificity Guardrail (`/api/ai/analyze-feedback`)**
   - Detects mismatches between 1–5 numeric scores and written tone (e.g., scoring `2/5` while writing *"Great job!"*).
   - Scores feedback specificity (`1–10`), flags missing behavioral context, offers a one-click calibrated rewrite, and generates 30-day coaching actions when any dimension is `<= 3`.
2. **3-Month Plain-English Trend & Growth Summary (`/api/ai/trend-summary`)**
   - Summarizes each employee's multi-month trajectory in plain English, citing score shifts and recurring themes along with practical next steps.
3. **Plain-English HR & Manager Q&A (`/api/ai/hr-query`)**
   - Grounds Gemini directly on the live 20-employee roster and review history to answer questions such as *"Who hasn't been reviewed this month?"*, *"Who needs coaching?"*, or *"Who improved the most over the last 3 months?"*, returning clickable employee cards.

> **Zero-config preview fallback:** Before `.env.local` keys are added, the app automatically runs on an in-memory 20-employee preview dataset and deterministic local heuristics (clearly badged in the top bar). As soon as Supabase and Gemini credentials are set, it switches seamlessly to live PostgreSQL persistence and Gemini AI.

---

## Architecture & Tech Stack

- **Frontend / Server**: Next.js 16 (App Router, TypeScript), Tailwind CSS v4, Lucide Icons
- **Database**: Supabase PostgreSQL (`src/lib/supabase.ts`, `src/lib/data-service.ts`, `supabase/setup.sql`)
- **AI**: Google Gemini API via `@google/genai` (`src/lib/gemini.ts`)

### Database Schema (`supabase/setup.sql`)
- `public.team_members`: 2 managers + 20 employees (`id`, `name`, `email`, `role`, `title`, `department`, `avatar_initials`).
- `public.reviews`: One row per employee per monthly check-in (`id`, `employee_id`, `manager_id`, `review_month`, `output_quality`, `attendance`, `teamwork`, generated `overall_score`, `comment`, `ai_consistency_note`, `created_at`, `updated_at`), with a unique constraint on `(employee_id, review_month)`.

---

## Local Setup & Deployment

### 1. Set Up Supabase
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor -> New Query**, paste the entire contents of [`supabase/setup.sql`](./supabase/setup.sql), and click **Run**. This creates both tables, RLS policies, indexes, 2 managers, 20 employees, and 3+ months of realistic sample reviews.
3. Copy your **Project URL** and **anon public key** from **Project Settings -> API**.

### 2. Get a Free Gemini API Key
1. Visit [Google AI Studio](https://aistudio.google.com/apikey) and create a free API key.

### 3. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash-lite
```

### 4. Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Deploy to Vercel
1. Push `crystal-people-lite` to a GitHub repository.
2. Import the repository in [Vercel](https://vercel.com).
3. Add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `GEMINI_API_KEY`, and `GEMINI_MODEL` under **Project Settings -> Environment Variables**.
4. Deploy.

---

## Technical Note: Why I Used AI the Way I Did, and What I Would Improve With More Time

### Why I used AI this way
Monthly performance tools fail when managers write rushed, generic notes (*"Good month"*) or leave numeric scores misaligned with written comments. Rather than adding a decorative chatbot, I placed Gemini at three high-leverage points in the actual check-in workflow:

1. **Before submission (Manager Quality Guardrail):** Catching score-vs-comment contradictions and nudging vague feedback toward specific behaviors *before* an employee reads it improves fairness and psychological safety.
2. **Across time (3-Month Trend Synthesis & Coaching Actions):** Employees and busy managers rarely synthesize 9–12 dimension ratings across months manually; plain-English trajectory summaries surface inflection points (e.g., recovering attendance or slipping quality) and turn low scores into concrete 30-day actions.
3. **Across the whole team (Grounded HR Q&A):** Managers often just want a fast operational answer (*"Who hasn't been reviewed this month?"* or *"Who is declining?"*) without exporting CSVs. Grounding Gemini strictly on the 20-employee review snapshot ensures factual, auditable answers with clickable links to each employee.

Structured JSON output (`responseMimeType: "application/json"`) keeps responses deterministic and directly renderable as UI badges, one-click rewrites, and employee links—while keeping `GEMINI_API_KEY` strictly on the server.

### What I would improve with more time
- **Real Authentication & Row-Level Security:** Replace the hardcoded prototype directory with Supabase Auth (magic links / Google Workspace SSO) and scope RLS policies so employees can only read their own reviews while managers only view/edit their direct reports.
- **Cross-Manager Calibration & Bias Checks:** Add an end-of-cycle calibration view comparing rating distributions across departments and flagging potential leniency/severity drift before reviews finalize.
- **Automated Monthly Reminders & Draft Pre-fills:** Schedule a mid-month reminder (Slack/email) listing pending check-ins and let managers attach sprint/ticket highlights when drafting reviews.
- **AI Evaluation Suite & Caching:** Cache 3-month trend summaries per `(employee_id, latest_review_updated_at)` in Supabase to avoid redundant API calls, and add automated prompt regression tests to verify no hallucinated names or scores in HR Q&A.
