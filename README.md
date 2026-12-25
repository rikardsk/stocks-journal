# Stock Journal

A local-first web application for tracking daily stock portfolio performance, market benchmarks, individual holdings and watchlists, and macro/earnings catalysts — built as a modern replacement for an Excel stock journal.

## Features

- **Daily Journal Ledger**: Log and edit daily snapshots with OMXS30, Portfolio Value (SEK), optional Cash Flow adjustments, USD/SEK, Nasdaq, Gold ($), and comments. Automatically computes 1D % changes, daily gain in SEK, and monthly groupings.
- **Automated Market Data**: One-click fetching of live and historical closes for **OMXS30 (`^OMX`)**, **Nasdaq (`^IXIC`)**, **USD/SEK (`SEK=X`)**, and **Gold (`GC=F`)**, plus live stock quotes and FX rates via Yahoo Finance.
- **Portfolio & Watchlist**: Track individual stock positions (shares, average cost, currency, market value, unrealized P&L, next earnings date) alongside a watchlist with target prices. Click any symbol to open an interactive **Stock Chart Drawer** with multi-horizon performance (`1D`, `1W`, `1M`, `YTD`, `1Y`) and 52-week ranges.
- **Analytics & Monthly Summary**: Indexed performance comparison (Portfolio vs OMXS30, Nasdaq, and Gold) with event markers, equity curve, daily P&L bars, and monthly summary tables including Alpha vs OMXS30 and Win Rate.
- **Events & Macro Calendar**: Built-in presets for FOMC (FED) meetings, Riksbank rate decisions, and US & Swedish market holidays, plus custom earnings, dividend, and macro events — with earnings sync from your portfolio/watchlist and historical portfolio reaction lookup.
- **Excel & CSV Bridge**: Import existing `.xlsx` or `.csv` journals and export your data back to `.xlsx` or `.csv` at any time.
- **Local-First & Dark Mode**: Data is stored locally in `data/journal.json` (excluded from Git to keep personal financial data private; automatically initialized with sample data on first run). Includes light and dark themes.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS 4, Recharts, Lucide React
- **Backend**: Node.js, Express 5
- **Import / Export**: SheetJS (`xlsx`)

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+ recommended)

### Install & Run (Development)

```bash
npm install
npm run dev
```

This starts the Express API server on `http://localhost:3001` and the Vite dev server on `http://localhost:5173`. Open [http://localhost:5173](http://localhost:5173) in your browser.

On Windows, you can also double-click `Start Stock Journal.bat` to install dependencies (if needed), start both servers, and open the app automatically.

### Production Build

```bash
npm run build
npm start
```

## Project Structure

```text
├── server/
│   ├── index.js           # Express API server & local JSON store
│   ├── marketService.js   # Yahoo Finance market data & quote fetching
│   └── seedData.js        # Default sample data & macro/holiday presets
├── src/
│   ├── components/        # UI views (Ledger, Analytics, Portfolio, Events, Chart Drawer, etc.)
│   ├── utils/             # API client, performance calculations, Excel/CSV helpers
│   ├── App.tsx            # Main application shell & navigation
│   └── types.ts           # TypeScript interfaces
├── data/                  # Local journal.json (git-ignored, created on first run)
└── Start Stock Journal.bat
```
