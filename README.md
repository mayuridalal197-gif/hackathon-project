# The Agent Trio – AI Event Planner

A responsive AI event-planning application built with React, Vite, Express, and Gemini.

## Features

- Create event plans from event type, date, budget in INR, and guest count
- Three collaborating agents: Mastermind, Workhorse, and Devil's Advocate
- Event schedule, budget allocation, checklist, and AI review
- My Events page with view, delete, and export actions
- Download event plans as JSON or printable PDF
- Interactive Checklists page with filters and progress tracking
- Past-date validation and exact budget allocation
- Demo mode when Gemini is unavailable
- Responsive dashboard for desktop and mobile

## AI Skills & Agent Capabilities

The planner uses three AI agents in a sequential workflow:

1. **Mastermind** analyzes the event type, date, budget, and guest count. It breaks the event into prioritized tasks, assigns an owner to each task, and drafts the event-day schedule.
2. **Workhorse** receives the event details and Mastermind's output. It prepares the INR budget allocation, an execution checklist, and an execution plan.
3. **Devil's Advocate** reviews the combined plan for budget overruns, missing contingency, scheduling conflicts, unrealistic timing, and missing tasks. It returns an approval status, summary, and findings.

If the review does not approve the plan or identifies blockers, its findings are sent back to Workhorse for one correction pass. Devil's Advocate then reviews the updated plan. The workflow makes at most two review calls; the server normalizes budget allocations to the entered budget before returning the plan.

## AI Prompts Used

The following are the prompt templates currently used by the backend. Values in `${...}` are inserted at runtime; they are not literal values or secrets.

### Mastermind Agent Prompt

**Purpose:** Turn the submitted event details into prioritized, assigned tasks and a time-slot schedule.

```text
You are Mastermind, an event planning agent. Event input: ${context}. Create a practical task list and a same-day event schedule with time slots. Return ONLY valid JSON with this shape: {"eventSummary":string,"tasks":[{"id":string,"title":string,"priority":"High|Medium|Low","owner":string,"status":"pending","due":string}],"schedule":[{"id":string,"time":string,"endTime":string,"title":string,"type":string,"duration":string}]}. Use INR, account for the guest count, and avoid conflicting tasks.
```

### Workhorse Agent Prompt

**Purpose:** Use the event details and Mastermind's response to create budget, checklist, and execution-plan data.

```text
You are Workhorse, an execution agent. Event input: ${context}. Mastermind output: ${JSON.stringify(mastermind)}. Generate a practical budget breakdown in INR, an interactive-style checklist, and an execution plan. The sum of budget breakdown amounts must equal exactly the total budget. Return ONLY valid JSON with this shape: {"budget":{"total":number,"remaining":number,"currency":"INR","breakdown":[{"category":string,"percentage":number,"amount":number,"color":string}]},"checklist":[{"id":string,"title":string,"owner":string,"completed":false}],"executionPlan":[{"phase":string,"timing":string,"action":string}]}.
```

### Devil's Advocate Agent Prompt

**Purpose:** Review the assembled plan and return approval plus categorized findings.

```text
You are Devil's Advocate, a strict event-plan reviewer. Event input: ${context}. Review this plan: ${JSON.stringify(plan)}. Detect budget overruns, missing contingency, scheduling conflicts, unrealistic timing, and missing tasks. Return ONLY valid JSON with this shape: {"approved":boolean,"summary":string,"issues":[{"severity":"blocker|warning|suggestion","category":string,"message":string}]}. Set approved false if a blocker exists.
```

### Workhorse Correction Prompt

**Purpose:** If the review is not approved or identifies blockers, ask Workhorse to correct the budget, checklist, and execution plan using the review findings.

```text
You are Workhorse correcting a generated plan. Event input: ${context}. Previous plan: ${JSON.stringify(plan)}. The Devil's Advocate found these corrections: ${JSON.stringify(advocate.issues)}. Correct the budget, checklist, and execution plan. The corrected budget breakdown must sum exactly to ${Number(details.budget)} INR. Return ONLY valid JSON with the same Workhorse shape: {"budget":{"total":number,"remaining":number,"currency":"INR","breakdown":[{"category":string,"percentage":number,"amount":number,"color":string}]},"checklist":[{"id":string,"title":string,"owner":string,"completed":false}],"executionPlan":[{"phase":string,"timing":string,"action":string}]}.
```

### Agent Collaboration Workflow

1. The backend validates the event form data and serializes it as `context`.
2. Mastermind runs first; its JSON response is included in Workhorse's prompt.
3. The server combines Mastermind's tasks and schedule with Workhorse's budget, checklist, and execution plan.
4. Devil's Advocate reviews that combined plan. If it is approved and has no blocker findings, the plan proceeds.
5. Otherwise, the server can send the review findings to Workhorse once for correction, then run the review again. The corrected output replaces the budget, checklist, and execution plan; the Mastermind task list and schedule remain in the plan.
6. The server returns the plan and individual agent results to the frontend.

### Gemini Model, Request, and Error Handling

The backend uses the model configured by `GEMINI_MODEL`; when it is unset, the code uses `gemini-2.5-flash`. It sends each prompt sequentially to Gemini's `generateContent` endpoint with temperature `0.4` and `responseMimeType` set to `application/json`. It reads and combines candidate text, removes an optional JSON code fence, and parses the result as JSON. The Gemini key is read only by the backend and is not included in frontend code or these prompts.

The implementation does **not** send a separate natural-language fallback prompt. If no Gemini key is configured, it immediately builds the deterministic demo plan. If a Gemini request fails, returns no text, or returns invalid JSON, the orchestration catches the error and returns that demo plan with a notice. The request, empty-response, and invalid-JSON errors are surfaced in the notice rather than prompting another AI agent.

## Tech Stack

- React and Vite
- Modern CSS and Lucide React icons
- Node.js and Express
- Gemini REST API (server-side only)

## Project Structure

```text
hackathon-project/
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── api.js
│   │   ├── dateUtils.js
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── backend/
│   ├── src/
│   │   ├── planner.js
│   │   └── server.js
│   └── package.json
├── netlify/
│   └── functions/
│       ├── health.mjs
│       └── plans.mjs
├── tests/
│   └── netlify-functions.test.mjs
├── netlify.toml
├── .env.example
└── package.json
```

## Setup

Prerequisites: Node.js 20 or newer and npm.

1. Install dependencies:

```bash
npm run install:all
```

2. Optionally enable live Gemini responses by copying `.env.example` to `backend/.env` and setting `GEMINI_API_KEY`. The key must remain on the backend; do not put it in a frontend environment file.

Without a Gemini key, the app uses its built-in demo planner.

## Run Locally

```bash
npm run dev
```

Open the frontend at http://localhost:5173. The backend health endpoint is http://localhost:3001/api/health.

## Build

```bash
npm run build
```

The production frontend files are written to `frontend/dist`.

## Deploy to Netlify

The project is configured for Netlify Functions. The shared planner in `backend/src/planner.js` is used by both the local Express API and the Netlify `health` and `plans` functions, so validation, Gemini calls, demo fallback, and budget normalization stay consistent.

1. Import this repository as a new site in Netlify. Netlify reads `netlify.toml` for the build command (`npm run build:netlify`), publish directory (`frontend/dist`), Functions directory, and API routes.
2. In the Netlify site settings, add `GEMINI_API_KEY` as an environment variable for Functions. Optionally set `GEMINI_MODEL` to choose a model; if omitted, the backend default is used. Do not add these values to frontend variables or commit them to the repository.
3. Trigger a deploy. Netlify serves the frontend and routes `/api/plans` and `/api/health` to their corresponding functions. No separate Express server is needed in production.

The Gemini key is read only in server-side code. If it is not configured, Netlify Functions return the built-in demo plan.

To run the functions locally through the Netlify development proxy, install the Netlify CLI if needed and run:

```bash
npx netlify-cli dev
```

This serves the app through `http://localhost:8888`. The existing `npm run dev` command remains unchanged for local frontend-and-Express development. The function handlers can also be tested without credentials using `npm run test:functions`.

## Data and Privacy

Saved events, generated plans, and checklist completion are stored in the browser's `localStorage`. They remain available in that browser after refresh, but are not synchronized across devices or stored in a centralized user database. Anyone using the same browser profile may be able to view its saved plans. Clearing browser site data removes them.

The Gemini API key is used only by the backend. If it is missing or the Gemini service is unavailable, the application returns a demo plan.

## Validation

- Past event dates are rejected by both the form and backend API.
- Budget must be greater than zero.
- Guest count must be a positive whole number.
- Budget category percentages total 100%, and allocated amounts match the entered budget.
