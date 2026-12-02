// Cloudflare Worker: looks up lowest buyouts on wowf.exchange (EU PvP Horde) for the Profession Cooldown Ledger.
// Runs only when someone clicks "Pull prices": one request in, one search per item out, nothing scheduled or stored.
// GET ?items=Arcanite Bar,Felcloth  ->  {"Arcanite Bar": 372700, "Felcloth": 7699, "_lastScan": "2026-11-29T14:19:50.000Z"}   (copper)
const MARKET = "EU PvP · Horde";
export default {
  async fetch(req) {
    const headers = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };
    // Only exact item-name searches on one market, capped, so this can't be used as an open proxy
    const names = [...new Set((new URL(req.url).searchParams.get("items") || "")
      .split(",").map(s => s.trim()).filter(s => s && s.length <= 60))].slice(0, 20);
    const prices = {};
    // When the market's auction house was last scanned (prices only change after a new scan)
    const scan = fetch("https://wowf.exchange/v1/markets").then(r => r.json())
      .then(ms => { const m = ms.find(m => m.market === MARKET); if (m?.lastScan) prices._lastScan = m.lastScan; })
      .catch(() => {});
    // One failed lookup leaves that item out instead of failing the whole pull
    await Promise.all([scan, ...names.map(async name => {
      try {
        // Keep to the parameters the site itself sends: wowf.exchange rejects ones it no longer knows
        const q = new URLSearchParams({ market: MARKET, access: "free", q: name,
          favouritesOnly: "0", page: "1", pageSize: "20" });
        const r = await fetch("https://wowf.exchange/v1/market/browse?" + q);
        if (!r.ok) { prices._error = `wowf.exchange answered ${r.status}`; return; }
        const hit = ((await r.json()).data || []).find(d => d.name === name);
        if (hit?.minBuyout > 0) prices[name] = hit.minBuyout;
      } catch {}
    })]);
    return new Response(JSON.stringify(prices), { headers });
  },
};
