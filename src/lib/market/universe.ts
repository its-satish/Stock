// NSE F&O universe — equities currently in the derivatives segment plus the
// four index futures. Public, well-known list; used as the scan universe.
// Some symbols can 404 on Yahoo — the engine degrades those to sim gracefully.

export interface UniverseEntry {
  symbol: string; // NSE symbol
  yahoo: string; // Yahoo Finance ticker
  name: string;
  lot: number; // indicative F&O lot size (for display only)
  index?: boolean;
}

const U = (symbol: string, name: string, lot = 1, index = false): UniverseEntry => ({
  symbol,
  yahoo: symbol === "NIFTY" || symbol === "BANKNIFTY" || symbol === "FINNIFTY" || symbol === "MIDCPNIFTY" ? `%5E${symbol}` : `${symbol}.NS`,
  name,
  lot,
  index,
});

export const UNIVERSE: UniverseEntry[] = [
  // ── indices ──
  U("NIFTY", "Nifty 50", 75, true),
  U("BANKNIFTY", "Nifty Bank", 30, true),
  U("FINNIFTY", "Nifty Financial Services", 65, true),
  U("MIDCPNIFTY", "Nifty Midcap Select", 120, true),

  // ── banking & financials ──
  U("HDFCBANK", "HDFC Bank", 550),
  U("ICICIBANK", "ICICI Bank", 700),
  U("SBIN", "State Bank of India", 750),
  U("KOTAKBANK", "Kotak Mahindra Bank", 400),
  U("AXISBANK", "Axis Bank", 625),
  U("INDUSINDBK", "IndusInd Bank", 500),
  U("BANKBARODA", "Bank of Baroda", 2925),
  U("PNB", "Punjab National Bank", 8000),
  U("CANBK", "Canara Bank", 4500),
  U("FEDERALBNK", "Federal Bank", 5000),
  U("IDFCFIRSTB", "IDFC First Bank", 7500),
  U("AUBANK", "AU Small Finance Bank", 1000),
  U("BANDHANBNK", "Bandhan Bank", 2800),
  U("RBLBANK", "RBL Bank", 2000),
  U("YESBANK", "Yes Bank", 74000),
  U("BAJFINANCE", "Bajaj Finance", 750),
  U("BAJAJFINSV", "Bajaj Finserv", 500),
  U("BAJAJHLDNG", "Bajaj Holdings", 125),
  U("JIOFIN", "Jio Financial Services", 4700),
  U("SBILIFE", "SBI Life Insurance", 375),
  U("HDFCLIFE", "HDFC Life Insurance", 1100),
  U("ICICIGI", "ICICI Lombard", 550),
  U("ICICIPRULI", "ICICI Prudential Life", 2450),
  U("LICI", "Life Insurance Corp", 750),
  U("SHRIRAMFIN", "Shriram Finance", 900),
  U("CHOLAFIN", "Cholamandalam Investment", 625),
  U("MUTHOOTFIN", "Muthoot Finance", 150),
  U("LTF", "L&T Finance", 2500),
  U("PFC", "Power Finance Corp", 1300),
  U("RECLTD", "REC Ltd", 2050),
  U("IRFC", "Indian Railway Finance", 2000),
  U("HUDCO", "Housing & Urban Devp", 2400),
  U("MANAPPURAM", "Manappuram Finance", 1500),
  U("PEL", "Piramal Enterprises", 500),
  U("ABCAPITAL", "Aditya Birla Capital", 1875),
  U("IIFL", "IIFL Finance", 1750),

  // ── IT & tech ──
  U("TCS", "Tata Consultancy Services", 175),
  U("INFY", "Infosys", 400),
  U("HCLTECH", "HCL Technologies", 350),
  U("WIPRO", "Wipro", 1500),
  U("TECHM", "Tech Mahindra", 600),
  U("LTIM", "LTIMindtree", 150),
  U("PERSISTENT", "Persistent Systems", 150),
  U("COFORGE", "Coforge", 175),
  U("MPHASIS", "Mphasis", 150),
  U("OFSS", "Oracle Financial Services", 50),
  U("KPITTECH", "KPIT Technologies", 425),
  U("TATAELXSI", "Tata Elxsi", 100),
  U("ZENSARTECH", "Zensar Technologies", 1200),
  U("CYIENT", "Cyient", 575),
  U("NEWGEN", "Newgen Software", 550),

  // ── oil, gas & energy ──
  U("RELIANCE", "Reliance Industries", 250),
  U("ONGC", "Oil & Natural Gas Corp", 1925),
  U("IOC", "Indian Oil Corp", 3250),
  U("BPCL", "Bharat Petroleum", 900),
  U("HINDPETRO", "Hindustan Petroleum", 1500),
  U("GAIL", "GAIL India", 2275),
  U("PETRONET", "Petronet LNG", 1150),
  U("IGL", "Indraprastha Gas", 725),
  U("MGL", "Mahanagar Gas", 350),
  U("GUJGASLTD", "Gujarat Gas", 650),
  U("NTPC", "NTPC", 750),
  U("POWERGRID", "Power Grid Corp", 1800),
  U("TATAPOWER", "Tata Power", 1350),
  U("ADANIPOWER", "Adani Power", 400),
  U("ADANIGREEN", "Adani Green Energy", 300),
  U("ADANIENSOL", "Adani Energy Solutions", 400),
  U("JSWENERGY", "JSW Energy", 1350),
  U("NHPC", "NHPC", 2900),
  U("SJVN", "SJVN", 3000),
  U("SUZLON", "Suzlon Energy", 6500),
  U("INOXWIND", "Inox Wind", 1000),
  U("TORNTPOWER", "Torrent Power", 350),

  // ── metals & mining ──
  U("TATASTEEL", "Tata Steel", 5500),
  U("JSWSTEEL", "JSW Steel", 675),
  U("HINDALCO", "Hindalco Industries", 700),
  U("VEDL", "Vedanta", 575),
  U("JINDALSTEL", "Jindal Steel & Power", 625),
  U("SAIL", "Steel Authority of India", 4000),
  U("NMDC", "NMDC", 2700),
  U("COALINDIA", "Coal India", 1050),
  U("NATIONALUM", "National Aluminium", 4875),
  U("HINDZINC", "Hindustan Zinc", 475),
  U("APLAPOLLO", "APL Apollo Tubes", 275),
  U("JSL", "Jindal Stainless", 900),

  // ── auto & ancillaries ──
  U("MARUTI", "Maruti Suzuki", 50),
  U("TATAMOTORS", "Tata Motors", 550),
  U("M&M", "Mahindra & Mahindra", 200),
  U("EICHERMOT", "Eicher Motors", 100),
  U("HEROMOTOCO", "Hero MotoCorp", 150),
  U("BAJAJ-AUTO", "Bajaj Auto", 75),
  U("TVSMOTOR", "TVS Motor", 350),
  U("ASHOKLEY", "Ashok Leyland", 3300),
  U("BOSCHLTD", "Bosch", 25),
  U("MOTHERSON", "Samvardhana Motherson", 4600),
  U("BALKRISIND", "Balkrishna Industries", 100),
  U("MRF", "MRF", 25),
  U("APOLLOTYRE", "Apollo Tyres", 825),
  U("JKTYRE", "JK Tyre Industries", 1300),
  U("EXIDEIND", "Exide Industries", 675),
  U("SONACOMS", "Sona BLW Precision", 1225),
  U("ENDURANCE", "Endurance Technologies", 250),
  U("BHARATFORG", "Bharat Forge", 425),
  U("UNOMINDA", "Uno Minda", 500),
  U("SUPRAJIT", "Suprajit Engineering", 1100),

  // ── FMCG & consumer ──
  U("HINDUNILVR", "Hindustan Unilever", 300),
  U("ITC", "ITC", 1600),
  U("NESTLEIND", "Nestle India", 250),
  U("BRITANNIA", "Britannia Industries", 125),
  U("TATACONSUM", "Tata Consumer Products", 550),
  U("DABUR", "Dabur India", 675),
  U("GODREJCP", "Godrej Consumer", 600),
  U("MARICO", "Marico", 825),
  U("COLPAL", "Colgate-Palmolive India", 275),
  U("UPL", "UPL", 1500),
  U("PIDILITIND", "Pidilite Industries", 250),
  U("VBL", "Varun Beverages", 675),
  U("UNITDSPR", "United Spirits", 275),
  U("RADICO", "Radico Khaitan", 200),
  U("EMAMILTD", "Emami", 900),
  U("PATANJALI", "Patanjali Foods", 500),
  U("HINDCOPPER", "Hindustan Copper", 1875),

  // ── pharma & healthcare ──
  U("SUNPHARMA", "Sun Pharmaceutical", 350),
  U("DRREDDY", "Dr Reddys Labs", 625),
  U("CIPLA", "Cipla", 375),
  U("DIVISLAB", "Divis Laboratories", 100),
  U("TORNTPHARM", "Torrent Pharmaceuticals", 175),
  U("APOLLOHOSP", "Apollo Hospitals", 125),
  U("LUPIN", "Lupin", 350),
  U("AUROPHARMA", "Aurobindo Pharma", 650),
  U("ZYDUSLIFE", "Zydus Lifesciences", 475),
  U("ALKEM", "Alkem Laboratories", 150),
  U("MANKIND", "Mankind Pharma", 100),
  U("GLENMARK", "Glenmark Pharmaceuticals", 425),
  U("IPCALAB", "Ipca Laboratories", 250),
  U("BIOCON", "Biocon", 1200),
  U("GRANULES", "Granules India", 1900),
  U("LAURUSLABS", "Laurus Labs", 1300),
  U("MAXHEALTH", "Max Healthcare", 525),
  U("FORTIS", "Fortis Healthcare", 950),
  U("NATCOPHARM", "Natco Pharma", 350),

  // ── cement & infra ──
  U("ULTRACEMCO", "UltraTech Cement", 50),
  U("GRASIM", "Grasim Industries", 250),
  U("SHREECEM", "Shree Cement", 50),
  U("AMBUJACEM", "Ambuja Cements", 1000),
  U("ACC", "ACC", 250),
  U("DALBHARAT", "Dalmia Bharat", 125),
  U("JKCEMENT", "JK Cement", 100),
  U("LT", "Larsen & Toubro", 175),
  U("ADANIPORTS", "Adani Ports & SEZ", 475),
  U("ADANIENT", "Adani Enterprises", 300),
  U("GMRAIRPORT", "GMR Airports", 2600),
  U("IRB", "IRB Infrastructure", 4300),
  U("KEC", "KEC International", 325),
  U("RVNL", "Rail Vikas Nigam", 1375),
  U("IRCON", "Ircon International", 2150),
  U("TITAGARH", "Titagarh Rail Systems", 575),

  // ── telecom ──
  U("BHARTIARTL", "Bharti Airtel", 475),
  U("IDEA", "Vodafone Idea", 85000),
  U("INDUSTOWER", "Indus Towers", 725),
  U("TATACOMM", "Tata Communications", 175),

  // ── retail, apparel & others ──
  U("DMART", "Avenue Supermarts", 150),
  U("TRENT", "Trent", 100),
  U("ZOMATO", "Eternal (Zomato)", 2425),
  U("NYKAA", "FSN E-Commerce (Nykaa)", 2875),
  U("PAYTM", "One97 Communications", 325),
  U("POLICYBZR", "PB Fintech", 375),
  U("SWIGGY", "Swiggy", 1125),
  U("NAUKRI", "Info Edge India", 75),
  U("JUBLFOOD", "Jubilant FoodWorks", 400),
  U("DEVYANI", "Devyani International", 2725),
  U("WESTLIFE", "Westlife Foodworld", 500),
  U("PAGEIND", "Page Industries", 25),
  U("ABFRL", "Aditya Birla Fashion", 2125),
  U("RAYMOND", "Raymond", 175),
  U("BATAINDIA", "Bata India", 575),
  U("RELAXO", "Relaxo Footwears", 325),

  // ── capital goods & industrials ──
  U("SIEMENS", "Siemens", 275),
  U("ABB", "ABB India", 100),
  U("CGPOWER", "CG Power & Industrial", 1225),
  U("BHEL", "Bharat Heavy Electricals", 8300),
  U("THERMAX", "Thermax", 200),
  U("POLYCAB", "Polycab India", 150),
  U("HAVELLS", "Havells India", 250),
  U("KEI", "KEI Industries", 125),
  U("AIAENG", "AIA Engineering", 100),
  U("CUMMINSIND", "Cummins India", 175),
  U("ASHOKA", "Ashoka Buildcon", 650),
  U("GODREJPROP", "Godrej Properties", 275),

  // ── real estate ──
  U("DLF", "DLF", 275),
  U("OBEROIRLTY", "Oberoi Realty", 250),
  U("PRESTIGE", "Prestige Estates", 350),
  U("PHOENIXLTD", "Phoenix Mills", 125),
  U("LODHA", "Macrotech Developers", 225),
  U("BRIGADE", "Brigade Enterprises", 800),

  // ── chemicals & fertilizers ──
  U("ASIANPAINT", "Asian Paints", 200),
  U("BERGEPAINT", "Berger Paints India", 1750),
  U("SRF", "SRF", 275),
  U("PIIND", "PI Industries", 175),
  U("DEEPAKNTR", "Deepak Nitrite", 200),
  U("TATACHEM", "Tata Chemicals", 475),
  U("COROMANDEL", "Coromandel International", 475),
  U("CHAMBLFERT", "Chambal Fertilisers", 900),
  U("GNFC", "Gujarat Narmada Valley", 625),
  U("ATUL", "Atul", 75),
  U("NAVINFLUOR", "Navin Fluorine", 100),

  // ── psu & misc ──
  U("BEL", "Bharat Electronics", 3800),
  U("HAL", "Hindustan Aeronautics", 150),
  U("BDL", "Bharat Dynamics", 800),
  U("MAZDOCK", "Mazagon Dock", 175),
  U("COCHINSHIP", "Cochin Shipyard", 425),
  U("GRSE", "Garden Reach Shipbuilders", 550),
  U("CONCOR", "Container Corp", 1000),
  U("IEX", "Indian Energy Exchange", 900),
  U("TITAN", "Titan Company", 175),
  U("INDIGO", "InterGlobe Aviation", 150),
];

// filter placeholders/empties and dedupe by symbol
const seen = new Set<string>();
export const UNIVERSE_CLEAN: UniverseEntry[] = UNIVERSE.filter((e) => {
  if (!e.symbol || !e.name || e.lot === 0) return false;
  if (seen.has(e.symbol)) return false;
  seen.add(e.symbol);
  return true;
}).map((e) => ({ ...e }));

export const UNIVERSE_SIZE = UNIVERSE_CLEAN.length;

export const byYahoo = new Map<string, UniverseEntry>(UNIVERSE_CLEAN.map((e) => [e.yahoo, e]));
export const bySymbol = new Map<string, UniverseEntry>(UNIVERSE_CLEAN.map((e) => [e.symbol, e]));
