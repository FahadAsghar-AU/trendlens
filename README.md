# TrendLens — Live Financial Market Tracker

**TrendLens** is a responsive, client-side financial market dashboard built as a **1st-semester AICT course project** by **Fahad Asghar** and **Hussain Mujtaba**. It tracks live prices and 30-day historical trends for top **Stocks**, **Currencies**, and **Cryptocurrencies** directly in the browser—with no backend server, database, or custom CSS files required.

## Features

* **Responsive Multi-Page Layout:** Built with Bootstrap 5's 12-column grid and Flexbox utilities across `index.html`, `category.html`, and `detail.html`—stacking cleanly on mobile and expanding into 3-column grids on desktop.

* **Live Market Overview:** Displays the top **3 assets** per category on the home page, with **View All** pages loading **6 assets** per category via URL query parameters (`?type=stocks|currencies|cryptos`).

* **Interactive 30-Day Trend Charts:** Powered by Chart.js on HTML5 `<canvas>`, featuring dynamic profit/loss coloring (`#16834a` green for gains, `#d14343` red for losses) and a custom `cursorLine` plugin that draws a vertical dashed crosshair on hover.

* **Profit/Loss Trend Indicators:**

  * **Stock cards** (Home & Category) show **1-day % change** from Finnhub (`▲` green for positive, `▼` red for negative, `−` gray for flat).

  * **Detail pages** calculate **30-day % change** client-side across all asset types (stocks, currencies, and cryptos).

* **Client-Side Caching (`localStorage`):** Uses TTL (Time-To-Live) expiration to protect free-tier API quotas:

  * Live prices (`mp_price_*`): **30 seconds**

  * Stock daily % changes (`mp_change_*`): cached alongside stock quotes

  * 30-day chart history (`mp_chart_*`): **10 minutes**

* **Resilient Fetching & Auto-Refresh:** Uses `async/await`, `Promise.all`, and `Promise.allSettled` so a single failed or rate-limited request doesn't break the rest of the dashboard, paired with a **30-second auto-refresh** (plus a 1-second countdown on `detail.html`) and a manual **Refresh Prices** button.

## How It Works

1. **`index.html`** loads with `loadHomePage(false)`, checks `localStorage` for fresh cached prices, fetches expired or missing prices from Finnhub, ExchangeRate-API, and CoinGecko in parallel, and injects 3 cards into each empty Bootstrap `.row` (`#stocks-grid`, `#currencies-grid`, `#cryptos-grid`). Clicking **Refresh Prices** calls `loadHomePage(true)` to bypass the 30-second cache.

2. **`category.html`** reads `?type=` with `URLSearchParams`, highlights the matching tab in the pill navigation bar (`data-category`), and renders all 6 assets for that category.

3. **`detail.html`** reads `?type=`, `?symbol=`, and `?name=` from the URL, renders a 30-day Chart.js line graph from CoinGecko (crypto) or Twelve Data (stocks & currencies), updates the live price and 30-day trend badge, and runs a 1-second countdown to the next refresh.

## Tech Stack

* **Markup:** HTML5

* **Styling:** [Bootstrap 5.3.3](https://getbootstrap.com/) via jsDelivr CDN *(zero custom CSS files)*

* **Charting:** [Chart.js](https://www.chartjs.org/) via CDN

* **Logic & Browser APIs:** Vanilla JavaScript (ES6+), Fetch API, `localStorage`, `URLSearchParams`, DOM API, Canvas 2D API, and Timers API (`setInterval`)

## Project Structure

```
trendlens/
├── index.html      # Home dashboard (top 3 stocks, currencies, cryptos)
├── category.html   # Full category view (6 assets via ?type=...)
├── detail.html     # Live price, 30-day trend badge, countdown & Chart.js graph
├── script.js       # API requests, TTL caching, DOM rendering & chart plugin
└── README.md       # Project documentation

```

## APIs Used

| API | Purpose in TrendLens | Endpoint(s) | Key Required? | Free-Tier Limits / Notes | 
| ----- | ----- | ----- | ----- | ----- | 
| [**Finnhub**](https://finnhub.io/) | Live stock prices (`c`) and daily % change (`dp`) | `/api/v1/quote` | Yes (`FINNHUB_KEY`) | 60 calls/min (30 calls/sec cap); personal use | 
| [**ExchangeRate-API**](https://www.exchangerate-api.com/) *(Open Access)* | Live currency exchange rates vs. 1 USD | `open.er-api.com/v6/latest/USD` | No | Updates once daily; rate-limited; attribution required | 
| [**CoinGecko**](https://www.coingecko.com/en/api) | Live USD crypto prices & 30-day crypto chart history | `/api/v3/simple/price` & `/api/v3/coins/{id}/market_chart` | No *(public tier)* | 5–15 calls/min depending on global load | 
| [**Twelve Data**](https://twelvedata.com/) | 30-day daily closing prices for stocks & currencies | `/time_series` (`interval=1day&outputsize=30`) | Yes (`TWELVE_DATA_KEY`) | 8 credits/min, 800 credits/day (Basic plan); non-commercial use | 

> **Attribution Note:** Because TrendLens uses the ExchangeRate-API Open Access endpoint, keep a visible attribution link (`Rates By Exchange Rate API` linking to `https://www.exchangerate-api.com`) in the HTML footer if you deploy it publicly.

## Getting Started

An active internet connection is required to load Bootstrap, Chart.js, and live API data.

### 1. Clone the repository

```
git clone https://github.com/FahadAsghar-AU/trendlens.git
cd trendlens

```

### 2. Add your own API keys

Never commit real API keys to a public repository. Keep placeholder strings in Git, and add your personal free keys locally:

1. Create a free account at [finnhub.io/register](https://finnhub.io/register) and copy your key from the dashboard.

2. Create a free account at [twelvedata.com/register](https://twelvedata.com/register) and copy your key from the dashboard.

3. Open `script.js` and update the key constants at the top of the file:

```
const FINNHUB_KEY = "YOUR_FINNHUB_API_KEY";
const TWELVE_DATA_KEY = "YOUR_TWELVE_DATA_API_KEY";

```

*(ExchangeRate-API and CoinGecko require no keys in this setup. Because TrendLens is purely client-side, any key placed in `script.js` is visible in browser DevTools—avoid deploying personal keys in production without a backend proxy.)*

### 3. Run locally

* **VS Code Live Server (Recommended):** Open the `trendlens/` folder in VS Code, install the *Live Server* extension, right-click `index.html`, and choose **Open with Live Server**.

* **Python local server:**

  ```
  python -m http.server 8000
  
  ```

  Then open `http://localhost:8000` in your browser.

* **Direct open:** Double-click `index.html`. *(A local server is recommended so relative links and `localStorage` behave consistently.)*

## Rate-Limit Notes

* **Twelve Data** limits the free Basic plan to **8 credits/min** and **800 credits/day** (resetting at midnight UTC). Rapidly switching between stock and currency detail pages may display `"Chart unavailable — wait 60s and refresh"`—wait a minute and reload.

* **CoinGecko's** keyless public tier fluctuates between **5 and 15 calls/min**. If crypto data pauses briefly, wait before refreshing.

## Planned Improvements

* Move `FINNHUB_KEY` and `TWELVE_DATA_KEY` behind a lightweight backend proxy (e.g., Node.js/Express or serverless functions) so API keys are never exposed to the browser.

* Add visible ExchangeRate-API attribution links to the footer of `index.html`, `category.html`, and `detail.html`.

* Add search/filtering, watchlist pinning, and selectable chart timeframes (7D, 30D, 90D).

## Team

Built collaboratively as a 1st-semester **AICT** group project:

* **Fahad Asghar** — [@FahadAsghar-AU](https://github.com/FahadAsghar-AU)

* **Hussain Mujtaba** — [@hussain726](https://github.com/hussain726)

## Credits & Attribution

* [Rates By Exchange Rate API](https://www.exchangerate-api.com)

* Market data provided by [Finnhub](https://finnhub.io/), [CoinGecko](https://www.coingecko.com/), and [Twelve Data](https://twelvedata.com/)

* UI powered by [Bootstrap 5.3.3](https://getbootstrap.com/) and charts by [Chart.js](https://www.chartjs.org/)