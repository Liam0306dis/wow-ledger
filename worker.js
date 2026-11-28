// Cloudflare Worker: looks up lowest buyouts on wowf.exchange (EU PvP Horde) for the Profession Cooldown Ledger.
// Runs only when someone clicks "Pull prices": one request in, one search per item out, nothing scheduled or stored.
// GET ?items=Arcanite Bar,Felcloth  ->  {"Arcanite Bar": 372700, "Felcloth": 7699}   (copper)
export default {
  async fetch(req) {
    const headers = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };
    // Only exact item-name searches on one market, capped, so this can't be used as an open proxy
    const names = [...new Set((new URL(req.url).searchParams.get("items") || "")
      .split(",").map(s => s.trim()).filter(s => s && s.length <= 60))].slice(0, 20);
    const prices = {};
    // One failed lookup leaves that item out instead of failing the whole pull
    await Promise.all(names.map(async name => {
      try {
        const q = new URLSearchParams({ market: "EU PvP · Horde", access: "free", q: name,
          hideUnsupported: "0", craftable: "0", favouritesOnly: "0", page: "1", pageSize: "20" });
        const r = await fetch("https://wowf.exchange/v1/market/browse?" + q);
        if (!r.ok) return;
        const hit = ((await r.json()).data || []).find(d => d.name === name);
        if (hit?.minBuyout > 0) prices[name] = hit.minBuyout;
      } catch {}
    }));
    return new Response(JSON.stringify(prices), { headers });
  },
};
