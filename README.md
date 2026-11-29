<div align="center">

<br />

# 🔍 OfferLens

### Zero-Trust Hybrid AI Offer & Internship Letter Decoder

<!-- Dynamic Typing Tagline -->
<a href="https://offerlensai.vercel.app">
  <img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=600&size=17&duration=3000&pause=900&color=10B981&center=true&vCenter=true&width=820&lines=Evidence-Backed+Fact+Sheets+%E2%80%94+Never+Hallucinated+Summaries.;On-Device+First+With+Gemini+Nano+4+%E2%80%94+Zero+Data+Egress+by+Default.;Two-Pass+Verbatim+Quote+Verification+%2B+Deterministic+Risk+Rubric.;Instant+Guest+Mode+or+Private+Dashboard+via+Supabase+RLS." alt="OfferLens Capabilities" />
</a>

<p align="center">
  <strong>🌐 Live Production App:</strong> <a href="https://offerlensai.vercel.app"><strong>https://offerlensai.vercel.app</strong></a>
</p>

<!-- Primary Action & Track Badges -->
[![Launch App](https://img.shields.io/badge/LAUNCH_LIVE_APP-offerlensai.vercel.app-10B981?style=for-the-badge&logo=vercel&logoColor=white)](https://offerlensai.vercel.app)
[![Hackathon](https://img.shields.io/badge/%23BuildHybridAI_2026-Web_Track-0F172A?style=for-the-badge&logo=googlechrome&logoColor=10B981)](https://offerlensai.vercel.app)
[![Local Inference](https://img.shields.io/badge/On--Device-Gemini_Nano_4-2563EB?style=for-the-badge&logo=googlegemini&logoColor=white)](#2-hybrid-ai--zero-trust-architecture)
[![Cloud Inference](https://img.shields.io/badge/Cloud_Fallback-Firebase_AI_Logic-F59E0B?style=for-the-badge&logo=firebase&logoColor=white)](#2-hybrid-ai--zero-trust-architecture)

<!-- Engineering Stack Pills -->
![React 19](https://img.shields.io/badge/React_19-0F172A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript_Strict-0F172A?style=flat-square&logo=typescript&logoColor=3178C6)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS_v4-0F172A?style=flat-square&logo=tailwindcss&logoColor=38BDF8)
![Vite](https://img.shields.io/badge/Vite-0F172A?style=flat-square&logo=vite&logoColor=646CFF)
![Supabase Auth + RLS](https://img.shields.io/badge/Supabase_Auth_%2B_RLS-0F172A?style=flat-square&logo=supabase&logoColor=3ECF8E)
![App Check](https://img.shields.io/badge/reCAPTCHA_Enterprise-App_Check-0F172A?style=flat-square&logo=googlecloud&logoColor=4285F4)

<br />

<p align="center">
  <a href="#1-the-problem--core-invariants">Problem & Invariants</a> •
  <a href="#2-hybrid-ai--zero-trust-architecture">Architecture</a> •
  <a href="#3-five-stage-progressive-pipeline">5-Stage Pipeline</a> •
  <a href="#4-dual-access-modes--capabilities">Capabilities</a> •
  <a href="#5-tech-stack--repository-topology">Tech Stack</a> •
  <a href="#6-quick-start--local-verification">Quick Start</a> •
  <a href="#7-threat-model--security-posture">Security</a> •
  <a href="#8-team">Team</a>
</p>

</div>

---

## 1. The Problem & Core Guarantees

> *"Offer and internship letters are written to be signed, not understood."*

Important details—like actual take-home pay, working hours, extendable probation, one-sided notice periods, training bonds, and certificate rules—are often hidden inside dense legal paragraphs. Most candidates sign first and discover the catch later.

### How OfferLens Changes That

| Without OfferLens | With OfferLens ([offerlensai.vercel.app](https://offerlensai.vercel.app)) |
| :--- | :--- |
| 📄 Dense legal paragraphs hide pay, hours, and exit rules | 📋 **Plain-English Fact Sheet** with exact quoted sentences from your letter |
| ⚠️ Hidden traps like unpaid extensions, bonds, or held certificates | 🚩 **Instant Risk Flags** checked by strict code rules (never AI guesswork) |
| ❓ Unsure what to clarify or negotiate before signing | 💬 **Ready-to-Send HR Questions** generated for every flag and missing detail |
| ☁️ Uploading sensitive personal letters to external servers | 🔒 **100% On-Device First** via Gemini Nano 4—your letter stays on your machine |

### Our 4 Core Guarantees

| Guarantee | What It Means for You |
| :--- | :--- |
| **🔒 1. Private by Default (On-Device First)** | When **Gemini Nano 4** is available in Chrome, your entire letter is analyzed locally on your device. **Nothing is uploaded anywhere.** |
| **✋ 2. Cloud Runs Only With Your Permission** | If Gemini Nano is unavailable, OfferLens stops and asks you first. Cloud AI runs **only** if you explicitly approve it for that run. |
| **📌 3. Every Fact Has an Exact Receipt** | Every extracted detail includes the exact sentence from your letter. If something is missing, OfferLens marks it `"Not stated"`—it never guesses. |
| **⚖️ 4. Strict Code Rules Score Risk (Not AI)** | No AI model decides how risky a clause is. A transparent TypeScript rules engine (`src/core/`) checks the facts and flags risks consistently every time. |

> [!IMPORTANT]
> **Your Raw Letter Is Never Saved:** OfferLens never stores your original offer letter in any database. Use the app instantly in **Guest Mode**, or sign in with **Supabase Auth** to save only your structured fact sheets and HR questions in a private dashboard protected by **Row-Level Security (RLS)**.

### Architectural Invariants

OfferLens is engineered around four strict non-negotiable guarantees:

| Invariant | Engineering Guarantee |
| :--- | :--- |
| **1. Zero-Egress Default** | When **Gemini Nano 4** is available in Chrome, extraction and verification run entirely inside browser memory. **Zero bytes leave the machine.** |
| **2. Per-Run Explicit Consent** | If Gemini Nano is unavailable, execution halts and prompts the user. Cloud inference via **Firebase AI Logic** runs **only** upon explicit per-run approval. |
| **3. Verbatim Quote Grounding** | Every extracted claim must map to an exact sentence in the source letter. Missing terms are marked `"Not stated"`, unverified facts are flagged, and contradictions are marked `"Needs review"`. |
| **4. Deterministic Risk Scoring** | **No LLM scores risk.** All risk flags and severity tiers are computed by a deterministic TypeScript rules rubric (`src/core/`). |

> [!IMPORTANT]
> **Zero Raw-Letter Persistence:** OfferLens **never** persists raw offer letter text to any database—neither on-device nor in the cloud. Users can analyze letters instantly without signing in, or log in via **Supabase Auth** to save structured fact sheets, risk flags, and Q&A history in a private workspace enforced by **PostgreSQL Row-Level Security (RLS)**.

---

## 2. Hybrid AI & Zero-Trust Architecture

OfferLens separates **probabilistic language extraction** from **deterministic verification and risk scoring**, routing inference across local browser hardware and attested cloud endpoints through a single unified gateway (`src/ai/engine`).

### System Topology & Execution Routing

```mermaid
flowchart TB
    subgraph Client ["🖥️ Client Browser Sandbox (Zero-Trust Edge)"]
        direction TB
        IN["📄 Input Ingestion<br/>Paste Text or Parse PDF / DOCX / TXT Locally"]
        GATE{"🔍 Local Capability Probe<br/>Gemini Nano 4 Available?"}
        NANO["⚡ On-Device Model<br/>Gemini Nano 4 via Firebase AI Logic"]
        CONSENT{"🛡️ Explicit User Consent<br/>Per-Run Cloud Opt-In?"}
        ABORT["🛑 Execution Halted<br/>Zero Network Traffic"]

        IN --> GATE
        GATE -- "Yes (Default)" --> NANO
        GATE -- "No" --> CONSENT
        CONSENT -- "Declined" --> ABORT
    end

    subgraph Cloud ["☁️ Firebase Edge (Attested Cloud Fallback)"]
        direction TB
        APPCHECK["🔐 Firebase App Check<br/>reCAPTCHA Enterprise Fraud Defense"]
        FLASH["🚀 Cloud Models via Firebase AI Logic<br/>gemini-3.5-flash & gemini-3.5-flash-lite"]
        APPCHECK --> FLASH
    end

    subgraph Core ["⚙️ Deterministic Verification & Rules Core"]
        direction TB
        VERIFY["🔎 Two-Pass Evidence Audit<br/>1. Deterministic Substring Quote-Check<br/>2. Model Sentence Re-Anchoring"]
        RUBRIC["⚖️ Deterministic Risk Rubric<br/>Pure Code Rules — No LLM Scoring"]
        AGENTS["🤖 Grounded Agents & HR Generator<br/>Compare • Q&A • Plain-Language Deep-Dive"]
        UI["📊 Progressive Fact Sheet UI<br/>Instant 'Checking...' → Verified Report"]

        VERIFY --> RUBRIC --> AGENTS --> UI
    end

    subgraph Storage ["🗄️ Supabase Auth & PostgreSQL (Multi-Tenant Isolation)"]
        DB[("🔒 Supabase Auth + RLS + Owner Filter<br/>Personal Dashboard, History & Q&A<br/>(Zero Raw Letter Text Stored)")]
    end

    CONSENT -- "Agreed (This Run)" --> APPCHECK
    NANO --> VERIFY
    FLASH --> VERIFY
    UI -. "Optional Save (Authenticated Users)" .-> DB

    style Client fill:#0B1120,stroke:#10B981,stroke-width:2px,color:#F8FAFC
    style Cloud fill:#1E1B18,stroke:#F59E0B,stroke-width:2px,color:#FEF3C7
    style Core fill:#0F172A,stroke:#38BDF8,stroke-width:2px,color:#F8FAFC
    style Storage fill:#090D16,stroke:#34D399,stroke-width:2px,color:#ECFDF5
```

### Consent & Data Boundary Sequence

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Browser as Browser Sandbox (React 19)
    participant Nano as Gemini Nano 4 (Local)
    participant Firebase as Firebase AI Logic + App Check
    participant Core as Deterministic Rubric & Verifier
    participant Supabase as Supabase Auth + Postgres (RLS)

    User->>Browser: Continue as Guest OR Sign In (Supabase Auth)
    User->>Browser: Paste text or upload PDF / DOCX / TXT
    Browser->>Browser: Extract text locally in browser memory
    Browser->>Nano: Check on-device availability

    alt Gemini Nano 4 Available (Default Path)
        Browser->>Nano: Run rule-guided structured extraction
        Nano-->>Browser: Candidate facts + evidence quotes
    else Nano Unavailable
        Browser->>User: Request explicit per-run cloud consent
        alt User Declines
            User-->>Browser: Decline
            Browser-->>User: Stop — zero data transmitted
        else User Agrees
            User-->>Browser: Grant consent for this run
            Browser->>Firebase: Attested request (App Check token)
            Firebase-->>Browser: Candidate facts + evidence quotes
        end
    end

    Browser-->>User: Render progressive sheet ("checking…")
    Browser->>Core: Run deterministic quote-check + sentence verification
    Core->>Core: Score risks via code rubric & build HR questions
    Core-->>Browser: Verified fact sheet + flags + questions
    Browser-->>User: Replace with final verified report

    opt Authenticated User Saves to Dashboard
        Browser->>Supabase: Persist facts, flags & Q&A (Raw letter excluded)
        Supabase-->>Browser: Isolated under user_id RLS policy
    end
```
## 3. Five-Stage Progressive Pipeline

OfferLens turns a raw offer letter into a verified, risk-scored fact sheet in seconds—automatically running **on-device via Gemini Nano 4** by default, or seamlessly falling back to **consent-gated Cloud AI** in Stages 2 & 3 when local Nano is unavailable.

```mermaid
flowchart LR
    S1["<b>1. Local Parse</b><br/>PDF • DOCX • TXT<br/><i>Browser Memory</i>"] --> S2["<b>2. Hybrid Extract</b><br/>Gemini Nano 4 (Local)<br/><i>or Cloud (w/ Consent)</i>"]
    S2 --> S3["<b>3. 2-Pass Verify</b><br/>Code Quote-Check<br/><i>+ Hybrid Re-Anchor</i>"]
    S3 --> S4["<b>4. Risk & HR Engine</b><br/>Deterministic Code<br/><i>Zero AI Guesswork</i>"]
    S4 --> S5["<b>5. Progressive UI</b><br/>Instant 'Checking…'<br/><i>→ Verified Sheet</i>"]

    style S1 fill:#0F172A,stroke:#38BDF8,stroke-width:2px,color:#F8FAFC
    style S2 fill:#064E3B,stroke:#10B981,stroke-width:2px,color:#ECFDF5
    style S3 fill:#1E1B4B,stroke:#818CF8,stroke-width:2px,color:#EEF2FF
    style S4 fill:#1E293B,stroke:#34D399,stroke-width:2px,color:#F8FAFC
    style S5 fill:#090D16,stroke:#10B981,stroke-width:2px,color:#ECFDF5
```

### How Each Stage Works Under the Hood

| Stage & Module | Engine / Runtime | What Happens (Plain English) | Verifiable Guarantee |
| :--- | :--- | :--- | :--- |
| **1️⃣ Local Ingestion**<br>`src/ai/upload` | **Browser Sandbox**<br>*(100% Client-Side)* | Paste text or upload `.pdf`, `.docx`, or `.txt`. Files are parsed directly inside browser memory and placed in the editor for review before any AI runs. | **Zero File Uploads:** Your raw document never touches a storage server. |
| **2️⃣ Hybrid Extraction**<br>`src/ai/extraction` | **Gemini Nano 4 (Local)**<br>*or* **Firebase AI Logic (Cloud)** | Runs **on-device by default**; if Nano is unavailable and you approve, runs via **Firebase AI Logic**. Extracts role, pay, hours, dates, probation, notice, bonds, and certificates under strict rules. | **No Hallucinations:** Explicit negatives (*"Unpaid"*) stay distinct from missing fields (`"Not stated"`). |
| **3️⃣ Two-Pass Verification**<br>`src/ai/evidence`<br>`src/agents/verify` | **Code Quote-Check**<br>+ **Hybrid Model Pass** | Every extracted fact is checked against your letter—first by exact substring code, then by a model pass (local or consented cloud) that snaps paraphrased quotes to the exact sentence. | **Evidence or Flagged:** Unverified claims are marked `Unverified` (never invented); conflicts show `Needs review`. |
| **4️⃣ Risk & HR Synthesis**<br>`src/core/` | **Deterministic TypeScript**<br>*(Pure Code Rules)* | Evaluates verified facts against employment & internship risk rules (unpaid work, bonds, asymmetric notice, missing certificates) and writes HR questions. | **100% Deterministic:** No AI model ever scores risk—pure auditable code does. |
| **5️⃣ Progressive Rendering**<br>`src/ui/` | **React 19 UI**<br>*(Non-Blocking Stream)* | Displays your extracted fact sheet the instant Stage 2 finishes in a live `"checking…"` state, then smoothly upgrades each row as Stage 3 verification completes. | **Sub-Second Feedback:** You read facts immediately while verification finishes in real time. |

> [!NOTE]
> **Why Two-Pass Verification Matters:** Standard AI summarizers silently drop awkward clauses or invent plausible-sounding numbers. Whether running locally on **Gemini Nano 4** or via **consented Cloud fallback**, OfferLens locks every fact to a verbatim sentence receipt—if the letter doesn't say it, the UI proves it.

<details>
<summary><b>⚡ Deep Dive: Traditional AI Wrappers vs. OfferLens Progressive Architecture</b></summary>

- **Traditional AI Apps (Blocking & Cloud-Only):** Force cloud upload → wait 15–30 seconds on a spinner → return a single unverified summary paragraph where hallucinated numbers look identical to real ones.
- **OfferLens (Hybrid, Progressive & Verifiable):** Local parse in milliseconds → on-device Nano extraction (or explicit opt-in cloud fallback) → structured sheet renders immediately (`"checking…"`) → deterministic quote-matcher locks every claim to exact letter text → pure-code rubric flags risks with receipts.

</details>

## 4. Dual Access Modes & Capabilities

### Zero-Friction Guest Mode vs. Private Authenticated Dashboard

OfferLens supports both immediate anonymous analysis and private multi-session tracking via **Supabase Auth & PostgreSQL**:

| Access Mode | How It Works | Data & Privacy Guarantee |
| :--- | :--- | :--- |
| **👤 Guest Mode**<br>*(Continue Without Login)* | Open [offerlensai.vercel.app](https://offerlensai.vercel.app) and analyze, compare, or export offers immediately with **zero account creation required**. | Ephemeral browser session only—nothing is saved to any database. |
| **🔐 Signed-In Workspace**<br>*(Login / Sign Up via Supabase Auth)* | Unlocks a personal **Dashboard** and **History** to save fact sheets, revisit past analyses, and store grounded Q&A threads across sessions. | Strict tenant isolation via **PostgreSQL Row-Level Security (RLS)** + owner filtering—no user can ever view or access another user's records. |

### Core Capabilities

| Capability | Engineering Implementation |
| :--- | :--- |
| **📋 Evidence-Anchored Fact Sheet** | Extracts role, company, compensation, working hours, start/end dates, duration, probation, notice period, leave policy, bonds, and completion certificates—each paired with its **exact quoted sentence**. |
| **🚩 Risk Flags With Receipts** | Deterministic rules detect unpaid work, excessive probation, one-sided notice periods, financial bonds, and missing certificates—attaching the exact clause receipt to every flag. |
| **❓ Targeted HR Questions** | Converts every risk flag and `"Not stated"` omission into an actionable, professional question ready to send to HR prior to signing. |
| **⚖️ Side-by-Side Offer Comparison** | Evaluates two offer letters head-to-head across every normalized dimension with an objective ranking and decision verdict. |
| **🤖 Grounded Q&A & Deep-Dive Agents** | Interactive Q&A agent (`gemini-3.5-flash`) answers follow-ups grounded strictly in the letter text; Deep-Dive agent (`gemini-3.5-flash-lite`) translates dense clauses into plain English. |
| **📤 Universal Exports** | Copy structured Markdown reports, or print/save formatted PDF reports directly from the browser in both Guest and Signed-In modes. |

### Execution Mode & Model Routing Matrix

| Execution Tier | Model & Runtime | Activation Rule | Privacy & Security Boundary |
| :--- | :--- | :--- | :--- |
| **Primary (Default)** | **Gemini Nano 4** *(Chrome Built-in AI via Firebase AI Logic)* | Automatic whenever local Nano is available | **100% Air-Gapped Inference** — Letter never leaves browser memory |
| **Extraction Fallback** | **Firebase AI Logic** *(Cloud)* | Only when Nano is unavailable **AND** per-run consent is granted | App Check attested; raw letter discarded immediately after inference |
| **Deep-Dive Agent** | **`gemini-3.5-flash-lite`** *(Firebase AI Logic)* | Explicit user trigger + consent | Plain-language clause breakdown verified against source quote |
| **Grounded Q&A Agent** | **`gemini-3.5-flash`** *(Firebase AI Logic)* | Explicit user trigger + consent | Answers constrained strictly to the active letter's text |

> [!TIP]
> **Single AI Entrypoint (`src/ai/engine`):** All on-device and cloud model invocations route exclusively through Firebase AI Logic—no direct Gemini REST endpoints, no third-party AI SDKs, and zero API keys hardcoded in source files.

---

## 5. Tech Stack & Repository Topology

### Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend Runtime** | React 19, Vite, TypeScript, Tailwind CSS v4 | Progressive UI rendering, client-side PDF/DOCX/TXT parsing, responsive report views |
| **On-Device AI** | Gemini Nano 4 *(Firebase AI Logic)* | Local zero-network extraction and verification |
| **Cloud AI** | `gemini-3.5-flash` & `gemini-3.5-flash-lite` | Consent-gated fallback extraction, grounded Q&A, and clause deep-dives |
| **Auth & Persistence** | Supabase Auth + PostgreSQL (RLS) | Optional login/signup, personal dashboard, saved analyses, and Q&A history isolated per user |
| **Abuse Protection** | Firebase App Check + reCAPTCHA Enterprise | Token-attested model requests (`Fraud Defense`) minted at startup with auto-refresh |
| **Testing & Harness** | `jiti` + `gate-runner.html` | Fast TypeScript unit tests and browser-level Gemini Nano verification harness |
| **Hosting & Edge** | Vercel ([offerlensai.vercel.app](https://offerlensai.vercel.app)) | Continuous deployment and global edge delivery |

### Repository Structure

```text
offerlens/
├── src/
│   ├── ai/            # Unified Firebase AI Logic engine (single SDK import),
│   │                  # hybrid router, extraction rules, quote-checker, PDF/DOCX/TXT parser
│   ├── agents/        # Verification pass, side-by-side compare, grounded Q&A, deep-dive
│   ├── core/          # Deterministic risk rubric & HR question generator
│   ├── ui/            # App shell, progressive report views, agent rail, design system
│   ├── pages/         # Analyse, Compare, Dashboard, History, Login
│   ├── auth/          # Supabase Auth session & guest/user state lifecycle
│   └── db/            # Supabase client, RLS-scoped analyses repository, Q&A message store
├── test/              # Deterministic unit tests (jiti) & live verification scripts
└── gate-runner.html   # Standalone browser harness for on-device Gemini Nano testing
```

---

## 6. Quick Start & Local Verification

### 1. Clone & Install Dependencies

```bash
git clone [https://github.com/](https://github.com/)<your-username>/offerlens.git
cd offerlens
npm install
```

### 2. Configure Environment Variables

Create a `.env` file in the repository root:

```env
VITE_FIREBASE_API_KEY=your_firebase_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_firebase_project_id
VITE_FIREBASE_APP_ID=your_firebase_app_id
VITE_RECAPTCHA_ENTERPRISE_KEY=your_recaptcha_enterprise_site_key
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

> [!CAUTION]
> **Security Hygiene:** Never commit `.env` to version control and never place the Supabase `service_role` secret key in the frontend or repository. Only `VITE_SUPABASE_ANON_KEY` belongs in the client bundle; cross-user data isolation is enforced at the database layer via PostgreSQL Row-Level Security (RLS).

### 3. Run Development Server & Production Build

```bash
npm run dev      # Start local Vite development server
npm run build    # Run strict TypeScript check (tsc) + production bundle (vite)
```

<details>
<summary><b>🧪 Expand: On-Device Nano Harness & Unit Test Suite</b></summary>

- **Browser On-Device Harness (`gate-runner.html`):** Open `gate-runner.html` in a Gemini Nano–enabled Chrome instance to benchmark local extraction latency, JSON schema adherence, and quote fidelity directly on your hardware.
- **Unit & Verification Suites (`test/`):** Execute TypeScript unit tests via `jiti` to verify the deterministic risk rubric, verbatim substring quote-checker, date/duration derivation logic, and HR question generator.

</details>

---

## 7. Threat Model & Security Posture

| Security Dimension | Threat Mitigated | Enforcement Mechanism |
| :--- | :--- | :--- |
| **Document Confidentiality** | Unauthorized upload of sensitive employment contracts | On-device Gemini Nano 4 runs locally by default; cloud execution blocks until explicit per-run user consent |
| **Database Breach Exposure** | Leakage of raw offer letter text from cloud storage | Raw letter text is **never stored**—only structured facts, risk flags, and HR questions are persisted |
| **Cross-Tenant Data Access** | One user viewing another user's dashboard or history | **Supabase Auth** + PostgreSQL **Row-Level Security (RLS)** paired with explicit owner filters on every read and delete query |
| **API Quota & Bot Abuse** | Automated scraping or unauthorized cloud inference calls | **Firebase App Check** (reCAPTCHA Enterprise Fraud Defense) mints attestation tokens at startup and refreshes on failure |
| **Client Secret Exposure** | Extraction of privileged backend credentials from bundle | Zero secret keys in client code; all cloud AI traffic routes through App Check–protected Firebase AI Logic |

---

## 8. Team

Engineered for **#BuildHybridAI 2026 (Web Track)** — featuring **On-Device Gemini Nano 4 Integration** & Hybrid AI Architecture — by:

- **Muhammad Sharjeel Sarwar**
- **Hasnain Ahmad**

---

<div align="center">
  <sub>Built with privacy-first local AI • <a href="https://offerlensai.vercel.app">offerlensai.vercel.app</a></sub>
</div>
