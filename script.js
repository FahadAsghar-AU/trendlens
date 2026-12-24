const TWELVE_DATA_KEY = "YOUR_TWELVE_DATA_API_KEY";
const FINNHUB_KEY = "YOUR_FINNHUB_API_KEY";

const PRICE_CACHE_MS = 30000;
const CHART_CACHE_MS = 600000;

const ASSETS = {
  stocks: [
    { symbol: "AAPL", name: "Apple Inc." },
    { symbol: "TSLA", name: "Tesla Inc." },
    { symbol: "MSFT", name: "Microsoft Corp." },
    { symbol: "NVDA", name: "NVIDIA Corp." },
    { symbol: "GOOGL", name: "Alphabet Inc." },
    { symbol: "AMZN", name: "Amazon.com Inc." }
  ],
  currencies: [
    { symbol: "EUR/USD", base: "EUR", quote: "USD", name: "Euro / US Dollar" },
    { symbol: "GBP/USD", base: "GBP", quote: "USD", name: "British Pound / US Dollar" },
    { symbol: "USD/PKR", base: "USD", quote: "PKR", name: "US Dollar / Pakistani Rupee" },
    { symbol: "USD/JPY", base: "USD", quote: "JPY", name: "US Dollar / Japanese Yen" },
    { symbol: "AUD/USD", base: "AUD", quote: "USD", name: "Australian Dollar / US Dollar" },
    { symbol: "USD/CAD", base: "USD", quote: "CAD", name: "US Dollar / Canadian Dollar" }
  ],
  cryptos: [
    { symbol: "BTC/USD", id: "bitcoin", name: "Bitcoin" },
    { symbol: "ETH/USD", id: "ethereum", name: "Ethereum" },
    { symbol: "SOL/USD", id: "solana", name: "Solana" },
    { symbol: "XRP/USD", id: "ripple", name: "Ripple" },
    { symbol: "DOGE/USD", id: "dogecoin", name: "Dogecoin" },
    { symbol: "ADA/USD", id: "cardano", name: "Cardano" }
  ]
};

function formatPrice(value, type) {
  const num = parseFloat(value);
  if (isNaN(num)) return "N/A";
  const decimals = type === "currencies" ? 4 : num < 10 ? 4 : 2;
  const prefix = type === "currencies" ? "" : "$";
  return prefix + num.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

function saveCachedPrice(symbol, price) {
  if (!price || isNaN(parseFloat(price))) return;
  localStorage.setItem("mp_price_" + symbol, JSON.stringify({
    price: parseFloat(price),
    time: Date.now()
  }));
}

function getCachedPrice(symbol, allowStale = false) {
  const raw = localStorage.getItem("mp_price_" + symbol);
  if (!raw) return null;
  const parsed = JSON.parse(raw);
  if (allowStale || Date.now() - parsed.time < PRICE_CACHE_MS) {
    return parsed.price;
  }
  return null;
}

function saveCachedStockChange(symbol, changePercent) {
  if (changePercent === null || changePercent === undefined || changePercent === "") return;
  const change = Number(changePercent);
  if (!Number.isFinite(change)) return;
  localStorage.setItem("mp_change_" + symbol, String(change));
}

function getCachedStockChange(symbol) {
  const raw = localStorage.getItem("mp_change_" + symbol);
  if (raw === null) return null;
  const change = Number(raw);
  return Number.isFinite(change) ? change : null;
}

async function fetchStockPrices(stockList, forceRefresh = false) {
  const prices = {};
  const missing = [];

  stockList.forEach(s => {
    const cached = !forceRefresh ? getCachedPrice(s.symbol) : null;
    if (cached !== null && getCachedStockChange(s.symbol) !== null) prices[s.symbol] = cached;
    else missing.push(s.symbol);
  });

  if (missing.length === 0) return prices;

  await Promise.all(missing.map(async sym => {
    try {
      const res = await fetch(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(sym)}&token=${FINNHUB_KEY}`);
      const data = await res.json();
      const liveVal = data.c && data.c > 0 ? data.c : null;
      prices[sym] = liveVal || getCachedPrice(sym, true);
      saveCachedPrice(sym, liveVal);
      saveCachedStockChange(sym, data.dp);
    } catch {
      prices[sym] = getCachedPrice(sym, true);
    }
  }));

  return prices;
}

async function fetchCurrencyPrices(currencyList, forceRefresh = false) {
  const prices = {};
  const needed = currencyList.filter(c => {
    const cached = !forceRefresh ? getCachedPrice(c.symbol) : null;
    if (cached !== null) {
      prices[c.symbol] = cached;
      return false;
    }
    return true;
  });

  if (needed.length > 0) {
    try {
      const res = await fetch("https://open.er-api.com/v6/latest/USD");
      const data = await res.json();
      const rates = data.rates || {};

      needed.forEach(c => {
        let rate = null;
        if (c.base === "USD" && rates[c.quote]) {
          rate = rates[c.quote];
        } else if (c.quote === "USD" && rates[c.base]) {
          rate = 1 / rates[c.base];
        }
        prices[c.symbol] = rate || getCachedPrice(c.symbol, true);
        saveCachedPrice(c.symbol, rate);
      });
    } catch (err) {
      console.error("Currency fetch error:", err);
      needed.forEach(c => {
        prices[c.symbol] = getCachedPrice(c.symbol, true);
      });
    }
  }
  return prices;
}

async function fetchCryptoPrices(cryptoList, forceRefresh = false) {
  const prices = {};
  const needed = cryptoList.filter(c => {
    const cached = !forceRefresh ? getCachedPrice(c.symbol) : null;
    if (cached !== null) {
      prices[c.symbol] = cached;
      return false;
    }
    return true;
  });

  if (needed.length > 0) {
    try {
      const ids = needed.map(c => c.id).join(",");
      const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=usd`);
      if (!res.ok) throw new Error(`Crypto price request failed (${res.status})`);
      const data = await res.json();

      needed.forEach(c => {
        const liveVal = data[c.id]?.usd;
        prices[c.symbol] = liveVal || getCachedPrice(c.symbol, true);
        saveCachedPrice(c.symbol, liveVal);
      });
    } catch (err) {
      console.error("Crypto price fetch error:", err);
      needed.forEach(c => {
        prices[c.symbol] = getCachedPrice(c.symbol, true);
      });
    }
  }
  return prices;
}

function renderCards(containerId, items, type, prices) {
  const container = document.getElementById(containerId);
  container.innerHTML = items.map(item => {
    const change = type === "stocks" && prices ? getCachedStockChange(item.symbol) : null;
    const changeMarkup = change === null ? "" : `
      <span class="badge ${change > 0 ? "text-bg-success" : change < 0 ? "text-bg-danger" : "text-bg-secondary"}">
        ${change > 0 ? "▲" : change < 0 ? "▼" : "−"} ${change > 0 ? "+" : ""}${change.toFixed(2)}%
      </span>`;

    const columnClass = containerId === "category-grid"
      ? "col-12"
      : "col-12 col-md-6 col-lg-4";
    const cardLayoutClass = containerId === "category-grid"
      ? "d-flex flex-md-row align-items-md-center"
      : "h-100";

    return `
      <div class="${columnClass}">
        <a class="card ${cardLayoutClass} text-decoration-none text-dark border shadow-sm" href="detail.html?symbol=${encodeURIComponent(item.symbol)}&type=${type}&name=${encodeURIComponent(item.name)}">
          <div class="card-body d-flex flex-column flex-md-row align-items-md-center justify-content-md-between gap-3">
            <div>
              <div class="fw-bold fs-5">${item.symbol}</div>
              <div class="text-secondary">${item.name}</div>
              <span class="badge text-bg-light text-success text-uppercase mt-2">${type.slice(0, -1)}</span>
            </div>
            <div class="d-flex flex-column align-items-md-end gap-2 ms-md-auto">
              <div class="fs-4 fw-bold text-success">${prices ? formatPrice(prices[item.symbol], type) : "Loading..."}</div>
              ${changeMarkup}
            </div>
          </div>
        </a>
      </div>`;
  }).join("");
}

function setActiveCategoryTab(type) {
  document.querySelectorAll(".nav-pills [data-category]").forEach(tab => {
    const isActive = tab.dataset.category === type;
    tab.classList.toggle("active", isActive);

  });
}

let homeTimerStarted = false;

async function loadHomePage(forceRefresh) {
  const topStocks = ASSETS.stocks.slice(0, 3);
  const topCurrencies = ASSETS.currencies.slice(0, 3);
  const topCryptos = ASSETS.cryptos.slice(0, 3);

  if (!homeTimerStarted) {
    renderCards("stocks-grid", topStocks, "stocks", null);
    renderCards("currencies-grid", topCurrencies, "currencies", null);
    renderCards("cryptos-grid", topCryptos, "cryptos", null);
  }

  const results = await Promise.allSettled([
    fetchStockPrices(topStocks, forceRefresh),
    fetchCurrencyPrices(topCurrencies, forceRefresh),
    fetchCryptoPrices(topCryptos, forceRefresh)
  ]);
  const categories = [
    { type: "stocks", items: topStocks, grid: "stocks-grid" },
    { type: "currencies", items: topCurrencies, grid: "currencies-grid" },
    { type: "cryptos", items: topCryptos, grid: "cryptos-grid" }

  ];

  results.forEach((result, index) => {
    const category = categories[index];
    if (result.status === "fulfilled") {
      renderCards(category.grid, category.items, category.type, result.value);
    } else {
      console.error(`Error loading ${category.type} prices:`, result.reason);
      renderCards(category.grid, category.items, category.type, {});
    }
  });

  if (!homeTimerStarted) {
    homeTimerStarted = true;
    setInterval(() => loadHomePage(true), 30000);
  }
}

/* ================= 2. CATEGORY PAGE ================= */
async function loadCategoryPage(forceRefresh) {
  const params = new URLSearchParams(window.location.search);
  const type = params.get("type") || "stocks";
  const items = ASSETS[type] || ASSETS.stocks;

  const titles = { stocks: "All Stocks", currencies: "All Currencies", cryptos: "All Cryptocurrencies" };
  const activeType = ASSETS[type] ? type : "stocks";
  setActiveCategoryTab(activeType);
  document.getElementById("category-title").textContent = titles[activeType];

  renderCards("category-grid", items, type, null);

  try {
    let prices = {};
    if (type === "stocks") prices = await fetchStockPrices(items, forceRefresh);
    else if (type === "currencies") prices = await fetchCurrencyPrices(items, forceRefresh);
    else prices = await fetchCryptoPrices(items, forceRefresh);

    renderCards("category-grid", items, type, prices);
  } catch (err) {
    console.error("Error loading category page:", err);
    renderCards("category-grid", items, type, {});
  }
}

/* ================= 3. DETAIL PAGE ================= */
let chartInstance = null;
let oldestPrice = null;

async function loadDetailPage() {
  const params = new URLSearchParams(window.location.search);
  const symbol = params.get("symbol") || "AAPL";
  const type = params.get("type") || "stocks";
  const name = params.get("name") || symbol;

  setActiveCategoryTab(type);
  document.getElementById("asset-type").textContent = type;
  document.getElementById("asset-name").textContent = name;
  document.getElementById("asset-symbol").textContent = symbol;
  document.getElementById("back-link").href = `category.html?type=${type}`;

  // 1. Load 30-day historical chart
  await loadHistoricalChart(symbol, type);

  // 2. Show cached price immediately if available, then fetch live price
  const initialCached = getCachedPrice(symbol, true);
  if (initialCached) displayLivePrice(initialCached, type);
  await updateLivePrice(symbol, type);

  // 3. Start 30-second countdown & auto-refresh
  let secondsLeft = 30;
  const countdownEl = document.getElementById("countdown");

  setInterval(async () => {
    secondsLeft--;
    if (secondsLeft <= 0) {
      secondsLeft = 30;
      await updateLivePrice(symbol, type);
    }
    countdownEl.textContent = secondsLeft;
  }, 1000);
}

function displayLivePrice(currentPrice, type) {
  document.getElementById("live-price").textContent = formatPrice(currentPrice, type);

  if (oldestPrice) {
    const diffPercent = ((currentPrice - oldestPrice) / oldestPrice) * 100;
    const isProfit = diffPercent > 0;
    const isFlat = diffPercent === 0;
    const badge = document.getElementById("trend-percent");
    const sign = isProfit ? "+" : "";
    badge.textContent = `${sign}${diffPercent.toFixed(2)}% (30D Trend)`;
    badge.className = `badge my-2 ${isFlat ? "text-bg-secondary" : isProfit ? "text-bg-success" : "text-bg-danger"}`;

    if (chartInstance) {
      const ds = chartInstance.data.datasets[0];
      ds.data[ds.data.length - 1] = currentPrice;
      ds.borderColor = isProfit ? "#16834a" : "#d14343";
      ds.backgroundColor = isProfit ? "rgba(22, 131, 74, 0.1)" : "rgba(209, 67, 67, 0.1)";
      chartInstance.update("none");
    }
  }
}

async function updateLivePrice(symbol, type) {
  try {
    let priceMap = {};
    if (type === "stocks") {
      priceMap = await fetchStockPrices([{ symbol }], true);
    } else if (type === "currencies") {
      const [base, quote] = symbol.split("/");
      priceMap = await fetchCurrencyPrices([{ symbol, base, quote }], true);
    } else {
      const crypto = ASSETS.cryptos.find(asset => asset.symbol === symbol);
      if (!crypto) throw new Error(`Unknown cryptocurrency: ${symbol}`);
      priceMap = await fetchCryptoPrices([crypto], true);
    }

    const currentPrice = parseFloat(priceMap[symbol]);
    if (!isNaN(currentPrice)) displayLivePrice(currentPrice, type);
  } catch (err) {
    console.error("Error updating live price:", err);
  }
}
//check 10 min cache or fetch 30 daydata
async function loadHistoricalChart(symbol, type) {
  try {
    const cacheKey = "mp_chart_" + symbol;
    const cachedRaw = localStorage.getItem(cacheKey);
    let labels = [];//dates
    let prices = [];

    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (Array.isArray(parsed.prices) && parsed.prices.length > 1 && Date.now() - parsed.time < CHART_CACHE_MS) {
        labels = parsed.labels;
        prices = parsed.prices;
      }
    }

    if (prices.length === 0) {
      if (type === "stocks" || type === "currencies") {
        const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(symbol)}&interval=1day&outputsize=30&apikey=${TWELVE_DATA_KEY}`;
        const res = await fetch(url);
        const data = await res.json();
        if (!data.values) throw new Error("Twelve Data chart limit");
        const history = data.values.reverse();
        labels = history.map(p => p.datetime);
        prices = history.map(p => parseFloat(p.close));
      } else {
        const crypto = ASSETS.cryptos.find(asset => asset.symbol === symbol);
        if (!crypto) throw new Error(`Unknown cryptocurrency: ${symbol}`);
        const res = await fetch(`https://api.coingecko.com/api/v3/coins/${encodeURIComponent(crypto.id)}/market_chart?vs_currency=usd&days=30&interval=daily`);
        if (!res.ok) throw new Error(`Crypto history request failed (${res.status})`);
        const data = await res.json();
        const history = data.prices || [];
        labels = history.map(([timestamp]) => new Date(timestamp).toISOString().split("T")[0]);
        prices = history.map(([, price]) => price);//,skip timeskamp
      }

      if (prices.length < 2) throw new Error("Insufficient historical data");
      localStorage.setItem(cacheKey, JSON.stringify({ labels, prices, time: Date.now() }));
    }
    // handing data to chart.js
    oldestPrice = prices[0];
    const isProfit = prices[prices.length - 1] >= oldestPrice;
    const lineColor = isProfit ? "#16834a" : "#d14343";

    let cursorX = null;
    const ctx = document.getElementById("trendChart").getContext("2d");//Grabs the 2D drawing paintbrush
    if (chartInstance) chartInstance.destroy();

    chartInstance = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [{
          label: `${symbol} Price`,
          data: prices,
          borderColor: lineColor,
          backgroundColor: isProfit ? "rgba(22, 131, 74, 0.1)" : "rgba(209, 67, 67, 0.1)",
          borderWidth: 2,
          fill: true,//adds the transparent green/red glow
          tension: 0.3,
          pointRadius: 2
        }]
      },
      plugins: [{
        id: "cursorLine",
        afterDraw(chart) {
          if (cursorX === null) return;
          const { ctx: chartContext, chartArea } = chart;
          chartContext.save();
          chartContext.beginPath();
          chartContext.moveTo(cursorX, chartArea.top);
          chartContext.lineTo(cursorX, chartArea.bottom);
          chartContext.setLineDash([4, 4]);
          chartContext.strokeStyle = "#68786d";
          chartContext.lineWidth = 1;
          chartContext.stroke();
          chartContext.restore();
        }
      }],
      options: {
        responsive: true,
        maintainAspectRatio: false,//lets the chart stretch cleanly to fit Bootstrap's ratio-16x9
        interaction: { mode: "index", intersect: false, axis: "x" },//you don't have to aim your cursor directly on a tiny dot
        plugins: {
          legend: { display:false },
          tooltip: { mode: "index", intersect: false }
        },
        onHover(event, activeElements, chart) {
          const { left, right, top, bottom } = chart.chartArea;
          cursorX = event.type !== "mouseout" &&
            event.x >= left && event.x <= right &&
            event.y >= top && event.y <= bottom
            ? event.x
            : null;
          chart.draw();
        },
        scales: {
          x: { ticks: { color: "#68786d", maxTicksLimit: 7 }, grid: { display: true } },
          y: { ticks: { color: "#68786d" }, grid: { color: "#e3ebe5" } }
        }
      }
    });
  } catch (err) {
    console.error("Error loading chart:", err);
    document.getElementById("trend-percent").textContent = "Chart unavailable — wait 60s and refresh";
  }
}
