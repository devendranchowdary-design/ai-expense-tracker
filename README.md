# LedgerAI — Expense Tracker (with Google AI Studio Gemini Integration)

## Project Description

**LedgerAI Expense Tracker** is a responsive, zero-dependency CRUD web application for tracking personal and academic expenses. It supports full **Create, Read, Update, and Delete (CRUD)** operations with browser `localStorage` persistence, real-time filtering and sorting, spending summaries, CSV export, and optional **Google AI Studio (Gemini API)** integration for smart expense categorization and personalized spending insights.

## Technologies Used

- **Frontend:** Semantic HTML5 (`<dialog>`, `<search>`, native constraint validation), Modern CSS3 (`color-scheme: light dark`, `light-dark()`, CSS Grid, Container Queries), and Vanilla ES Modules JavaScript
- **AI Integration:** Google AI Studio Gemini REST API (`gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-2.0-flash`) with offline keyword-matching fallback
- **Persistence & Export:** Browser `localStorage` and client-side CSV export
- **Local Dev Server & Tests:** Node.js (`node:http`, `node:test`, `node:assert/strict`) with zero external dependencies

## Features

- **Full CRUD Operations:**
  - **Create:** Add expenses with title, positive amount, date, category, and optional notes with accessible inline validation.
  - **Read / Filter / Sort:** Search by title or notes, filter by category, and sort by date or amount in a responsive table (transforms into stacked cards on narrow screens).
  - **Update:** Edit any expense via a native modal `<dialog>` with light-dismiss support.
  - **Delete:** Confirm deletion via a modal `<dialog>` before removing entries.
- **Google AI Studio Integration:**
  - **Auto-Categorize:** Classifies an expense using your Gemini API key (or falls back to offline keyword detection when no key is set).
  - **Analyze with Gemini:** Summarizes spending patterns and suggests savings tips from your recorded expenses.
  - **Secure Key Handling:** Your Gemini API key is stored only in your browser's `localStorage` via the Settings dialog and is never hardcoded in source files.
- **Summary KPIs & Breakdown:** Displays total spent, transaction count, average expense, top category, and category share bars.
- **Theme Support & Utilities:** System/Light/Dark theme toggle in Settings, one-click demo dataset loader, and CSV export.

## Project Structure

```text
.
├── index.html             # Semantic HTML5 layout and native <dialog> modals
├── styles.css             # Responsive layout, dark mode tokens, container queries
├── server.js              # Zero-dependency Node.js static dev server
├── src/
│   ├── app.js             # DOM state, CRUD handlers, modals, CSV export
│   └── core/
│       ├── expenses.js    # Pure CRUD logic, filtering, summary math, offline fallback
│       └── gemini.js      # Google AI Studio Gemini REST API client
├── test/
│   └── expenses.test.js   # Unit tests for CRUD, summary, and Gemini helpers
├── .gitignore
├── package.json
└── README.md
```

## Execution Instructions

### Prerequisites

- [Node.js](https://nodejs.org/) v18 or higher (`node --version`)
- Optional: A free Gemini API key from [Google AI Studio](https://aistudio.google.com/)

### 1. Clone the Repository

```bash
git clone https://github.com/devendranchowdary-design/ai-expense-tracker.git
cd ai-expense-tracker
```

### 2. Run Automated Tests

```bash
npm test
```

### 3. Start the Web Application

```bash
npm start
```

Then open [http://localhost:3000](http://localhost:3000) in your browser.

### 4. Configure Google AI Studio (Optional)

1. Click **AI & Theme Settings** in the top-right header.
2. Paste your Gemini API key from [Google AI Studio](https://aistudio.google.com/) and choose a model (`gemini-2.5-flash` recommended).
3. Click **Save Settings**, then test **Auto-Categorize** or **Analyze with Gemini**.
