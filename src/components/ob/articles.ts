"use client";

// Four short, original educational pieces on the concepts the terminal draws.

export interface Article {
  slug: string;
  title: string;
  minutes: number;
  tag: string;
  excerpt: string;
  body: string[];
}

export const ARTICLES: Article[] = [
  {
    slug: "order-blocks",
    title: "What an order block actually is (and isn't)",
    minutes: 4,
    tag: "ORDER BLOCKS",
    excerpt: "The last opposing candle before a displacement move — why it matters, and how the terminal grades each block.",
    body: [
      "When a market moves violently, it usually leaves a fingerprint: the very last candle that traded against the move before it took off. Large participants accumulated or distributed there, and the unfilled interest often acts as a shelf when price returns. That shelf is what traders call an order block.",
      "Not every opposing candle qualifies. The terminal requires displacement — a body larger than 1.1× the 14-bar ATR with a range over 1.4× ATR — before it even looks for an origin candle. That filter kills most noise: on a typical F&O stock you'll see two to six blocks per day instead of twenty.",
      "Each block is then graded. Volume ratio compares the origin candle's volume to the recent average; displacement measures the impulse against ATR; and an unmitigated block (price hasn't closed through it yet) scores higher than one already spent. The strongest setups in the board combine all three.",
      "A block isn't a promise. It's a map of where a reaction is plausible. The trade comes from the reaction, not the zone itself — wait for price to arrive, then let the candles confirm before committing.",
    ],
  },
  {
    slug: "liquidity",
    title: "Liquidity pools: where the resting orders hide",
    minutes: 4,
    tag: "LIQUIDITY",
    excerpt: "Equal highs, equal lows, prior-day levels — and why sweeps of them reverse so often.",
    body: [
      "Retail traders love obvious levels. Two or three touches of the same high look like textbook resistance, and stop losses pile up just above it. Those clusters of stops and pending orders are liquidity — fuel an institutional player can harvest by pushing price through the level.",
      "The board maps three kinds: equal highs and equal lows (EQH / EQL, two-plus swings within 0.18× ATR), prior-day high and low (PDH / PDL), and the nearest untouched swing points. Each line shows its touch count and whether it has already been swept.",
      "A sweep is only interesting with context. A close back below an equal high after poking through it (a rejection sweep) biases the market downward — the liquidity was taken and nothing wanted to stay above. The score engine adds ±8 points for exactly that pattern.",
      "Practical use: don't place stops at the obvious line. Expect the sweep, and use the zone beyond it as your entry context instead.",
    ],
  },
  {
    slug: "fvg",
    title: "Fair value gaps — reading the inefficiency",
    minutes: 3,
    tag: "FVG",
    excerpt: "Three-candle imbalances that price often comes back to fill, and how fill % changes the trade.",
    body: [
      "When candle one's high sits below candle three's low (in an up-move), a price vacuum exists between them — nobody traded there on the way through. That vacuum is a fair value gap, and markets tend to revisit inefficiencies.",
      "The terminal tracks each gap's fill percentage in real time. A fresh gap (0–40% filled) still has magnetism; a gap that's more than 80% filled has mostly done its job. Only the freshest four gaps per side are drawn, so the chart stays readable.",
      "Gaps and order blocks tell complementary stories. A bullish OB marks where buying started; a bullish FVG marks where it was too efficient to fill. Price retracing into either is returning to a zone where imbalance existed — confluence of both is the highest-conviction area the scanner highlights.",
    ],
  },
  {
    slug: "volume-profile",
    title: "Volume profile: the market's memory of price",
    minutes: 3,
    tag: "VOLUME PROFILE",
    excerpt: "POC, value area, and why the amber histogram is the chart's most honest indicator.",
    body: [
      "Volume profile buckets every candle's volume into price bins over the visible window, then draws them as a horizontal histogram on the right of the chart. Where the histogram bulges, the market spent time; where it thins, price was rejected.",
      "The point of control (POC) is the single busiest price — the market's longest-running consensus. The value area (VAH–VAL) wraps the 70% of volume around it. Above VAH, most holders are underwater on longs; below VAL, most shorts are. Expect mean reversion inside the area and faster, more emotional moves outside it.",
      "On the terminal the profile is drawn behind the candles with the POC in amber. Combined with order blocks, it answers the classic question — is this zone stale or alive? An OB sitting inside the value area is being tested by an active market; an OB in thin profile is a zone price may simply slice through.",
    ],
  },
];
