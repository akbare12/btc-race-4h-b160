import { runBars } from './vendor/makefun-bars.ts';
/* Apex-Ultra V8 V156: 5-layer BTC race bot, btc-race-4h-20261129-1500. L1 anti-chop, L2 trend + pure-LP, L3 scale-in $300/bar, L4 stop -130 / trailing 180 arm +30, L5 quota engine with $197.50 micro-probe. */
const MIC = 1000000n;
const SYM0 = 'CBBTC';
const GATE = 200;
const QUOTA = 20;
const TARGET = 1000n * MIC;
const TRANCHE = 300n * MIC;
const PROBE = 197500000n;
const TRIM = 315n * MIC;
const REBUY = 312n * MIC;
const CHUNK = 120n * MIC;
let SYM = SYM0;
const closes: number[] = [];
const pureH: number[] = [];
let emaF = 0;
let emaS = 0;
let filledTrades = 0;
let probe = 'idle';
let coolUntil = -1;
let probeBuyId: string | null = null;
let probeSellId: string | null = null;
let probeBuyBar = -1;
let probeHolding = false;
let entryBar = -1;
let prevHolding = false;
let peak = 0n;
let trimmed = false;
let rebuyDue = false;
let trimSellId: string | null = null;
let exiting = false;
function roc(n: number): number { const l = closes.length; if (l <= n) return -999999; const c = closes[l - 1]; const p = closes[l - 1 - n]; return ((c - p) / p) * 10000; }
function range30(): number { const l = closes.length; const w = closes.slice(l - 30); let mn = Infinity; let mx = -Infinity; for (const x of w) { if (x < mn) mn = x; if (x > mx) mx = x; } return ((mx - mn) / closes[l - 1]) * 10000; }
function er30(): number { const l = closes.length; let s = 0; for (let j = l - 30; j < l; j++) s += Math.abs(closes[j] - closes[j - 1]); return s === 0 ? 0 : Math.abs(closes[l - 1] - closes[l - 31]) / s; }
function pureRoc22(): number { const l = pureH.length; if (l <= 22) return -999999; const a = pureH[l - 1]; const b = pureH[l - 23]; return ((a - b) / b) * 10000; }
function qtyFor(state: any, notional: bigint): bigint { const p = state.close(SYM); if (p === null || p === 0n) return 0n; return (notional * 10000000n) / p; }
async function main(): Promise<void> {
  await runBars({
    onHello(state: any): void { const s0 = state.hello.symbols[0]; if (s0 !== undefined && typeof s0.symbol === 'string') SYM = s0.symbol; },
    onBatch(state: any, batch: any): any[] {
      const i = state.seq;
      const orders: any[] = [];
      const c = state.close(SYM);
      if (c === null) return [];
      const cu = Number(c) / 100000;
      closes.push(cu);
      emaF = closes.length === 1 ? cu : emaF + (2 / 18) * (cu - emaF);
      emaS = closes.length === 1 ? cu : emaS + (2 / 42) * (cu - emaS);
      const d = state.depthAt(SYM);
      pureH.push(d === null ? 0 : Number(d[0]) / Math.sqrt(cu));
      if (state.warmingUp) return [];
      const n = closes.length;
      if (n < 50) return [];
      for (const f of batch.fills) { if (f.status === 'filled') filledTrades++; if (probeBuyId !== null && f.client_id === probeBuyId) { if (f.status === 'filled') { probeHolding = true; probe = 'cool'; coolUntil = i + 12; } else { probe = 'idle'; } probeBuyId = null; } if (probeSellId !== null && f.client_id === probeSellId) { if (f.status === 'filled') probeHolding = false; probeSellId = null; } if (trimSellId !== null && f.client_id === trimSellId) { if (f.status === 'rejected') { trimmed = false; rebuyDue = false; } trimSellId = null; } }
      if (probe === 'buySent' && probeBuyId !== null && i > probeBuyBar + 1) { probe = 'cool'; coolUntil = i + 12; probeBuyId = null; }
      if (probe === 'cool' && i > coolUntil) probe = 'idle';
      const held = state.positions.get(SYM);
      const val = held === undefined ? 0n : state.value(SYM, held.qty);
      const cost = held === undefined ? 0n : held.cost;
      const holding = held !== undefined && val >= 1n * MIC;
      const gainUsd = holding ? val - cost : 0n;
      const gainBps = holding && cost > 0n ? ((val - cost) * 10000n) / cost : 0n;
      if (holding && !prevHolding) { entryBar = i; peak = gainBps; }
      if (holding && gainBps > peak) peak = gainBps;
      prevHolding = holding;
      if (!holding) exiting = false;
      if (holding) {
        if (probeHolding) { if (probeSellId === null) { const id = 'ps' + i; probeSellId = id; orders.push({ side: 'sell', symbol: SYM, qty: held.qty, max_slippage_bps: 100, client_id: id }); } return orders; }
        if (gainBps <= -130n) exiting = true;
        if (peak >= 30n && gainBps <= peak - 180n) exiting = true;
        if (entryBar < 220 && i - entryBar >= 60 && gainUsd < 100n * MIC) exiting = true;
        if (exiting) { if (val <= 120n * MIC) { orders.push({ side: 'sell', symbol: SYM, qty: held.qty, max_slippage_bps: 100 }); exiting = false; } else { const q = qtyFor(state, CHUNK); if (q > 0n && q < held.qty) orders.push({ side: 'sell', symbol: SYM, qty: q, max_slippage_bps: 100 }); } return orders; }
        if (!trimmed && gainUsd >= 300n * MIC) { const q = qtyFor(state, TRIM); if (q > 0n && q < held.qty) { const id = 't' + i; trimSellId = id; trimmed = true; rebuyDue = true; orders.push({ side: 'sell', symbol: SYM, qty: q, max_slippage_bps: 100, client_id: id }); return orders; } }
        if (rebuyDue && cost < TARGET && state.cash >= REBUY) { rebuyDue = false; orders.push({ side: 'buy', symbol: SYM, notional_quote_units: REBUY, max_slippage_bps: 12 }); return orders; }
        if (cost < TARGET && state.cash >= TRANCHE) { orders.push({ side: 'buy', symbol: SYM, notional_quote_units: TRANCHE, max_slippage_bps: 12 }); return orders; }
        return orders;
      }
      if (held !== undefined && val > 0n && val < 1n * MIC) { orders.push({ side: 'sell', symbol: SYM, qty: held.qty, max_slippage_bps: 100 }); return orders; }
      if (probe === 'buySent') return orders;
      const entryOk = range30() >= 58 && er30() >= 0.35 && emaF > emaS && roc(35) >= 48 && pureRoc22() >= 8 && roc(10) < 77;
      if (i >= GATE && entryOk && state.cash >= TRANCHE) { orders.push({ side: 'buy', symbol: SYM, notional_quote_units: TRANCHE, max_slippage_bps: 12 }); return orders; }
      if (i >= GATE && probe === 'idle' && filledTrades < QUOTA && state.cash >= PROBE) { const id = 'pb' + i; probeBuyId = id; probeBuyBar = i; probe = 'buySent'; orders.push({ side: 'buy', symbol: SYM, notional_quote_units: PROBE, max_slippage_bps: 12, client_id: id }); return orders; }
      return orders;
    },
  });
}
main();
