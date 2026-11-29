// ─── Core market data types ───────────────────────────────────────────────────

export interface Candle {
  time: number; // epoch seconds (bar open, IST)
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Quote {
  symbol: string;
  name: string;
  price: number;
  prevClose: number;
  changePct: number;
  dayHigh: number;
  dayLow: number;
  updatedAt: number;
}

export type DataMode = "live" | "sim";

export interface SymbolState {
  symbol: string;
  name: string;
  candles15: Candle[]; // 15m intraday (today, enriched progressively)
  candles5: Candle[]; // 5m / 5d — fetched on demand for chart view
  quote: Quote | null;
  candlesUpdatedAt: number;
  dataMode: DataMode; // whether candles are live or simulated
  fetchError?: string;
}

// ─── SMC analysis types ───────────────────────────────────────────────────────

export type ZoneKind = "bullish" | "bearish";

export interface OrderBlock {
  kind: ZoneKind;
  top: number;
  bottom: number;
  time: number; // bar time of the OB candle
  timeEnd: number; // bar time of the displacement end
  volumeRatio: number; // OB candle vol vs avg vol
  mitigated: boolean;
  strength: number; // 0..100
}

export interface FVG {
  kind: ZoneKind;
  top: number;
  bottom: number;
  time: number;
  filledPct: number; // 0..100
  sizePct: number; // gap size relative to price
}

export interface LiquidityLevel {
  kind: ZoneKind; // bullish = sell-side liquidity below (resting buys), bearish = buy-side above
  price: number;
  time: number;
  touches: number;
  label: string; // EQH / EQL / PDH / PDL / SWING
  swept: boolean;
}

export interface VolumeProfile {
  bins: { priceLow: number; priceHigh: number; volume: number }[];
  poc: number; // point of control price
  vah: number; // value area high
  val: number; // value area low
}

export interface Swing {
  time: number;
  price: number;
  type: "high" | "low";
}

// Classic floor-trader pivots derived from the previous session's H/L/C.
export interface PivotLevels {
  pivot: number; // P
  r1: number;
  r2: number;
  r3: number;
  s1: number;
  s2: number;
  s3: number;
  prevHigh: number;
  prevLow: number;
  prevClose: number;
}

// Futures position-building classification (price × OI change).
// OI change is estimated from session-volume dynamics vs prior sessions.
export type BuildUpState =
  | "LONG_BUILDUP" // price ↑ + OI ↑
  | "SHORT_BUILDUP" // price ↓ + OI ↑
  | "LONG_UNWINDING" // price ↓ + OI ↓
  | "SHORT_COVERING" // price ↑ + OI ↓
  | "NEUTRAL";

export interface BuildUp {
  state: BuildUpState;
  label: string;
  priceChgPct: number; // day change %
  oiChgPct: number; // estimated OI change % (volume proxy)
  intensity: number; // 0..100 conviction of the build-up
}

export interface BiasVerdict {
  score: number; // -100..100  (negative = bearish, positive = bullish)
  label: "STRONG BULLISH" | "BULLISH" | "NEUTRAL" | "BEARISH" | "STRONG BEARISH";
  drivers: string[]; // human-readable reasons
}

export interface Analysis {
  symbol: string;
  timeframe: string;
  price: number;
  swings: Swing[];
  orderBlocks: OrderBlock[];
  fvgs: FVG[];
  liquidity: LiquidityLevel[];
  volumeProfile: VolumeProfile;
  bias: BiasVerdict;
  atr: number;
  ema9: number;
  ema21: number;
  vwap: number; // session VWAP (current day bucket)
  pivots: PivotLevels | null; // null when the window has no prior session
  analyzedAt: number;
}

// ─── Board / ranking types ────────────────────────────────────────────────────

// Compact pivot snapshot for board cards (full set lives on Analysis.pivots).
export interface RowPivots {
  pivot: number;
  r1: number;
  r2: number;
  r3: number;
  s1: number;
  s2: number;
  s3: number;
}

export interface SymbolRow {
  symbol: string;
  name: string;
  price: number;
  changePct: number;
  score: number; // -100..100
  label: BiasVerdict["label"];
  dataMode: DataMode;
  zone?: { kind: ZoneKind; top: number; bottom: number } | null; // nearest active OB
  buildUp?: BuildUp | null; // position-building state (OI est.)
  pivots?: RowPivots | null; // classic floor pivots for card rendering
  vwap?: number; // session VWAP (0 when unavailable)
  spark?: { o: number; h: number; l: number; c: number }[]; // last ~20 intraday bars for card sparklines
  candlesUpdatedAt: number;
}

export interface OverviewResponse {
  rows: SymbolRow[];
  status: EngineStatus;
  generatedAt: number;
}

export interface EngineStatus {
  running: boolean;
  liveRatio: number; // 0..1 share of symbols on live data
  mode: "live" | "degraded" | "sim" | "warming";
  universeSize: number;
  fetchedCount: number;
  lastSweepAt: number | null;
  nextRefreshAt: number;
  marketOpen: boolean;
  istTime: string;
}
