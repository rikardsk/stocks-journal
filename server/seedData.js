export const MACRO_PRESET_EVENTS = [
  // 2026 FOMC Meetings
  { date: '2026-01-28', type: 'FED', title: 'FOMC Rate Decision (Jan)', impact: 'high', notes: 'Federal Reserve interest rate decision & Powell press conference' },
  { date: '2026-03-18', type: 'FED', title: 'FOMC Rate Decision & SEP (Mar)', impact: 'high', notes: 'Includes Summary of Economic Projections (Dot Plot)' },
  { date: '2026-04-29', type: 'FED', title: 'FOMC Rate Decision (Apr)', impact: 'high', notes: 'Federal Reserve interest rate decision' },
  { date: '2026-06-17', type: 'FED', title: 'FOMC Rate Decision & SEP (Jun)', impact: 'high', notes: 'Includes updated Dot Plot projections' },
  { date: '2026-07-29', type: 'FED', title: 'FOMC Rate Decision (Jul)', impact: 'high', notes: 'Federal Reserve interest rate decision' },
  { date: '2026-09-16', type: 'FED', title: 'FOMC Rate Decision & SEP (Sep)', impact: 'high', notes: 'Includes updated Dot Plot projections' },
  { date: '2026-10-28', type: 'FED', title: 'FOMC Rate Decision (Oct)', impact: 'high', notes: 'Federal Reserve interest rate decision' },
  { date: '2026-12-09', type: 'FED', title: 'FOMC Rate Decision & SEP (Dec)', impact: 'high', notes: 'Final 2026 FOMC meeting with Dot Plot' },
  // 2027 FOMC Meetings
  { date: '2027-01-27', type: 'FED', title: 'FOMC Rate Decision (Jan 2027)', impact: 'high', notes: 'First 2027 FOMC meeting' },
  { date: '2027-03-17', type: 'FED', title: 'FOMC Rate Decision & SEP (Mar 2027)', impact: 'high', notes: 'Includes updated Dot Plot projections' },
  { date: '2027-04-28', type: 'FED', title: 'FOMC Rate Decision (Apr 2027)', impact: 'high', notes: 'Federal Reserve interest rate decision' },
  { date: '2027-06-16', type: 'FED', title: 'FOMC Rate Decision & SEP (Jun 2027)', impact: 'high', notes: 'Includes updated Dot Plot projections' },
  // Riksbank
  { date: '2026-11-05', type: 'MACRO', title: 'Riksbank Monetary Policy Decision', impact: 'high', notes: 'Swedish policy rate (styrränta) announcement' },
  { date: '2026-12-17', type: 'MACRO', title: 'Riksbank Monetary Policy Decision', impact: 'high', notes: 'Swedish policy rate announcement & report' },
  { date: '2027-01-28', type: 'MACRO', title: 'Riksbank Monetary Policy Decision', impact: 'high', notes: 'First 2027 Riksbank rate decision' },
];

export const HOLIDAY_PRESET_EVENTS = [
  // 2026 US (NYSE/Nasdaq) & Swedish (Nasdaq Stockholm) Market Holidays
  { date: '2026-01-01', type: 'HOLIDAY', title: 'US & SE Closed: New Year’s Day', impact: 'low', notes: 'NYSE, Nasdaq & Nasdaq Stockholm closed' },
  { date: '2026-01-06', type: 'HOLIDAY', title: 'SE Closed: Epiphany (Trettondedag jul)', impact: 'low', notes: 'Nasdaq Stockholm closed; US markets open' },
  { date: '2026-01-19', type: 'HOLIDAY', title: 'US Closed: Martin Luther King Jr. Day', impact: 'low', notes: 'NYSE & Nasdaq closed; Nasdaq Stockholm open' },
  { date: '2026-02-16', type: 'HOLIDAY', title: 'US Closed: Presidents’ Day', impact: 'low', notes: 'NYSE & Nasdaq closed; Nasdaq Stockholm open' },
  { date: '2026-04-03', type: 'HOLIDAY', title: 'US & SE Closed: Good Friday (Långfredagen)', impact: 'low', notes: 'NYSE, Nasdaq & Nasdaq Stockholm closed' },
  { date: '2026-04-06', type: 'HOLIDAY', title: 'SE Closed: Easter Monday (Annandag påsk)', impact: 'low', notes: 'Nasdaq Stockholm closed; US markets open' },
  { date: '2026-05-01', type: 'HOLIDAY', title: 'SE Closed: May Day (Första maj)', impact: 'low', notes: 'Nasdaq Stockholm closed; US markets open' },
  { date: '2026-05-14', type: 'HOLIDAY', title: 'SE Closed: Ascension Day (Kristi himmelsfärd)', impact: 'low', notes: 'Nasdaq Stockholm closed; US markets open' },
  { date: '2026-05-25', type: 'HOLIDAY', title: 'US Closed: Memorial Day', impact: 'low', notes: 'NYSE & Nasdaq closed; Nasdaq Stockholm open' },
  { date: '2026-06-19', type: 'HOLIDAY', title: 'US & SE Closed: Juneteenth / Midsummer Eve', impact: 'low', notes: 'NYSE, Nasdaq & Nasdaq Stockholm closed' },
  { date: '2026-07-03', type: 'HOLIDAY', title: 'US Closed: Independence Day (Observed)', impact: 'low', notes: 'NYSE & Nasdaq closed; Nasdaq Stockholm open' },
  { date: '2026-09-07', type: 'HOLIDAY', title: 'US Closed: Labor Day', impact: 'low', notes: 'NYSE & Nasdaq closed; Nasdaq Stockholm open' },
  { date: '2026-11-26', type: 'HOLIDAY', title: 'US Closed: Thanksgiving Day', impact: 'low', notes: 'NYSE & Nasdaq closed; Nasdaq Stockholm open (US half-day Fri)' },
  { date: '2026-12-24', type: 'HOLIDAY', title: 'SE Closed: Christmas Eve (Julafton)', impact: 'low', notes: 'Nasdaq Stockholm closed; US markets early close (13:00 ET)' },
  { date: '2026-12-25', type: 'HOLIDAY', title: 'US & SE Closed: Christmas Day (Juldagen)', impact: 'low', notes: 'NYSE, Nasdaq & Nasdaq Stockholm closed' },
  { date: '2026-12-31', type: 'HOLIDAY', title: 'SE Closed: New Year’s Eve (Nyårsafton)', impact: 'low', notes: 'Nasdaq Stockholm closed; US markets open' },

  // 2027 US (NYSE/Nasdaq) & Swedish (Nasdaq Stockholm) Market Holidays
  { date: '2027-01-01', type: 'HOLIDAY', title: 'US & SE Closed: New Year’s Day', impact: 'low', notes: 'NYSE, Nasdaq & Nasdaq Stockholm closed' },
  { date: '2027-01-06', type: 'HOLIDAY', title: 'SE Closed: Epiphany (Trettondedag jul)', impact: 'low', notes: 'Nasdaq Stockholm closed; US markets open' },
  { date: '2027-01-18', type: 'HOLIDAY', title: 'US Closed: Martin Luther King Jr. Day', impact: 'low', notes: 'NYSE & Nasdaq closed; Nasdaq Stockholm open' },
  { date: '2027-02-15', type: 'HOLIDAY', title: 'US Closed: Presidents’ Day', impact: 'low', notes: 'NYSE & Nasdaq closed; Nasdaq Stockholm open' },
  { date: '2027-03-26', type: 'HOLIDAY', title: 'US & SE Closed: Good Friday (Långfredagen)', impact: 'low', notes: 'NYSE, Nasdaq & Nasdaq Stockholm closed' },
  { date: '2027-03-29', type: 'HOLIDAY', title: 'SE Closed: Easter Monday (Annandag påsk)', impact: 'low', notes: 'Nasdaq Stockholm closed; US markets open' },
  { date: '2027-05-06', type: 'HOLIDAY', title: 'SE Closed: Ascension Day (Kristi himmelsfärd)', impact: 'low', notes: 'Nasdaq Stockholm closed; US markets open' },
  { date: '2027-05-31', type: 'HOLIDAY', title: 'US Closed: Memorial Day', impact: 'low', notes: 'NYSE & Nasdaq closed; Nasdaq Stockholm open' },
  { date: '2027-06-18', type: 'HOLIDAY', title: 'US Closed: Juneteenth (Observed)', impact: 'low', notes: 'NYSE & Nasdaq closed; Nasdaq Stockholm open' },
  { date: '2027-06-25', type: 'HOLIDAY', title: 'SE Closed: Midsummer Eve (Midsommarafton)', impact: 'low', notes: 'Nasdaq Stockholm closed; US markets open' },
  { date: '2027-07-05', type: 'HOLIDAY', title: 'US Closed: Independence Day (Observed)', impact: 'low', notes: 'NYSE & Nasdaq closed; Nasdaq Stockholm open' },
  { date: '2027-09-06', type: 'HOLIDAY', title: 'US Closed: Labor Day', impact: 'low', notes: 'NYSE & Nasdaq closed; Nasdaq Stockholm open' },
  { date: '2027-11-25', type: 'HOLIDAY', title: 'US Closed: Thanksgiving Day', impact: 'low', notes: 'NYSE & Nasdaq closed; Nasdaq Stockholm open (US half-day Fri)' },
  { date: '2027-12-24', type: 'HOLIDAY', title: 'US & SE Closed: Christmas Eve / Observed', impact: 'low', notes: 'Nasdaq Stockholm closed; US Christmas Day observed' },
  { date: '2027-12-31', type: 'HOLIDAY', title: 'SE Closed: New Year’s Eve (Nyårsafton)', impact: 'low', notes: 'Nasdaq Stockholm closed; US markets open' },
];

export function createSeedData() {
  const entries = [
    { id: 'seed-01', date: '2026-11-16', omx30: 2542.10, portfolioValue: 482500, cashFlowKr: 0, usdSek: 10.68, nasdaq: 18920.40, gold: 2612.50, comments: 'Quiet start to the week. Watching tech leadership.' },
    { id: 'seed-02', date: '2026-11-17', omx30: 2558.45, portfolioValue: 486200, cashFlowKr: 0, usdSek: 10.64, nasdaq: 19045.80, gold: 2628.10, comments: 'Strong bounce in Swedish industrials and US semis.' },
    { id: 'seed-03', date: '2026-11-18', omx30: 2551.20, portfolioValue: 484900, cashFlowKr: 0, usdSek: 10.69, nasdaq: 19012.30, gold: 2635.40, comments: 'Slight pullback before NVDA earnings.' },
    { id: 'seed-04', date: '2026-11-19', omx30: 2576.80, portfolioValue: 493400, cashFlowKr: 0, usdSek: 10.72, nasdaq: 19285.60, gold: 2648.90, comments: 'NVDA beat expectations — tech rallied broadly.' },
    { id: 'seed-05', date: '2026-11-20', omx30: 2584.30, portfolioValue: 496100, cashFlowKr: 0, usdSek: 10.75, nasdaq: 19340.15, gold: 2672.30, comments: 'Follow-through buying. Gold breaking higher on safe-haven bid.' },
    { id: 'seed-06', date: '2026-11-23', omx30: 2579.60, portfolioValue: 494800, cashFlowKr: 0, usdSek: 10.71, nasdaq: 19295.40, gold: 2660.00, comments: 'Consolidation day, trimmed one small position.' },
    { id: 'seed-07', date: '2026-11-24', omx30: 2595.10, portfolioValue: 499750, cashFlowKr: 0, usdSek: 10.66, nasdaq: 19410.20, gold: 2651.80, comments: 'SEK strengthening slightly; Nordic banks strong.' },
    { id: 'seed-08', date: '2026-11-25', omx30: 2608.90, portfolioValue: 504200, cashFlowKr: 0, usdSek: 10.62, nasdaq: 19498.75, gold: 2664.20, comments: 'Crossed 500k SEK milestone!' },
    { id: 'seed-09', date: '2026-11-26', omx30: 2612.40, portfolioValue: 505100, cashFlowKr: 0, usdSek: 10.61, nasdaq: 19498.75, gold: 2668.50, comments: 'US Thanksgiving — light volume on OMX.' },
    { id: 'seed-10', date: '2026-11-27', omx30: 2603.75, portfolioValue: 503200, cashFlowKr: 0, usdSek: 10.65, nasdaq: 19462.10, gold: 2659.40, comments: 'Half-day in US, slight profit taking.' },
    { id: 'seed-11', date: '2026-11-30', omx30: 2618.20, portfolioValue: 508900, cashFlowKr: 0, usdSek: 10.63, nasdaq: 19584.30, gold: 2678.90, comments: 'Solid month-end close for November.' },
    { id: 'seed-12', date: '2026-12-01', omx30: 2631.50, portfolioValue: 513600, cashFlowKr: 0, usdSek: 10.59, nasdaq: 19690.50, gold: 2685.20, comments: 'December starts strong. PMI numbers came in better than expected.' },
    { id: 'seed-13', date: '2026-12-02', omx30: 2624.80, portfolioValue: 511900, cashFlowKr: 0, usdSek: 10.62, nasdaq: 19655.10, gold: 2691.00, comments: 'Minor digestion after 2-day run.' },
    { id: 'seed-14', date: '2026-12-03', omx30: 2639.40, portfolioValue: 516800, cashFlowKr: 0, usdSek: 10.58, nasdaq: 19782.40, gold: 2704.60, comments: 'Gold above 2700. Added to quality compounder on dip.' },
    { id: 'seed-15', date: '2026-12-04', omx30: 2647.15, portfolioValue: 519400, cashFlowKr: 0, usdSek: 10.55, nasdaq: 19845.90, gold: 2698.30, comments: 'US payrolls goldilocks print — yields eased.' },
    { id: 'seed-16', date: '2026-12-07', omx30: 2638.90, portfolioValue: 517200, cashFlowKr: 0, usdSek: 10.58, nasdaq: 19790.20, gold: 2712.40, comments: 'Cautious positioning ahead of FOMC week.' },
    { id: 'seed-17', date: '2026-12-08', omx30: 2642.60, portfolioValue: 518500, cashFlowKr: 0, usdSek: 10.57, nasdaq: 19815.60, gold: 2719.80, comments: 'Flat session waiting for Fed decision tomorrow.' },
    { id: 'seed-18', date: '2026-12-09', omx30: 2668.40, portfolioValue: 527900, cashFlowKr: 0, usdSek: 10.48, nasdaq: 20112.80, gold: 2748.50, comments: 'FOMC cut 25bps with balanced tone. Big rally across equities & gold, USD/SEK dropped.' },
    { id: 'seed-19', date: '2026-12-10', omx30: 2679.10, portfolioValue: 531200, cashFlowKr: 0, usdSek: 10.46, nasdaq: 20195.40, gold: 2756.20, comments: 'Broadcom earnings boosted AI/semis further.' },
    { id: 'seed-20', date: '2026-12-11', omx30: 2671.50, portfolioValue: 529400, cashFlowKr: 0, usdSek: 10.49, nasdaq: 20140.10, gold: 2742.10, comments: 'Healthy Friday breather.' },
    { id: 'seed-21', date: '2026-12-14', omx30: 2682.30, portfolioValue: 533800, cashFlowKr: 0, usdSek: 10.47, nasdaq: 20230.60, gold: 2751.80, comments: 'Strong start to Riksbank week.' },
    { id: 'seed-22', date: '2026-12-15', omx30: 2675.90, portfolioValue: 531900, cashFlowKr: 0, usdSek: 10.51, nasdaq: 20188.20, gold: 2744.90, comments: 'Slightly softer tech; defensive names held up.' },
    { id: 'seed-23', date: '2026-12-16', omx30: 2689.40, portfolioValue: 536500, cashFlowKr: 0, usdSek: 10.48, nasdaq: 20295.70, gold: 2762.30, comments: 'US CPI inline with consensus.' },
    { id: 'seed-24', date: '2026-12-17', omx30: 2704.80, portfolioValue: 542100, cashFlowKr: 0, usdSek: 10.42, nasdaq: 20368.40, gold: 2771.00, comments: 'Riksbank held steady with constructive 2027 outlook. Swedish real estate & banks jumped.' },
    { id: 'seed-25', date: '2026-12-18', omx30: 2711.20, portfolioValue: 544800, cashFlowKr: 0, usdSek: 10.44, nasdaq: 20412.90, gold: 2768.40, comments: 'Triple witching Friday — smooth close at YTD highs.' },
  ];

  const events = [
    { id: 'evt-01', date: '2026-11-19', type: 'EARNINGS', title: 'NVIDIA (NVDA) Q3 Earnings', impact: 'high', notes: 'Key AI bellwether report after US close' },
    { id: 'evt-02', date: '2026-12-04', type: 'MACRO', title: 'US Non-Farm Payrolls (NFP)', impact: 'high', notes: 'November labor market report' },
    { id: 'evt-03', date: '2026-12-09', type: 'FED', title: 'FOMC Rate Decision & SEP', impact: 'high', notes: 'Federal Reserve interest rate decision & updated Dot Plot' },
    { id: 'evt-04', date: '2026-12-10', type: 'EARNINGS', title: 'Broadcom (AVGO) Earnings', impact: 'medium', notes: 'Semiconductor & infrastructure software earnings' },
    { id: 'evt-05', date: '2026-12-16', type: 'MACRO', title: 'US CPI Inflation Report', impact: 'high', notes: 'November Consumer Price Index release' },
    { id: 'evt-06', date: '2026-12-17', type: 'MACRO', title: 'Riksbank Rate Decision', impact: 'high', notes: 'Swedish central bank monetary policy announcement' },
    { id: 'evt-07', date: '2027-01-20', type: 'EARNINGS', title: 'Investor AB / Ericsson Q4 Preview', impact: 'medium', notes: 'Kickoff of Swedish Q4 reporting season' },
    { id: 'evt-08', date: '2027-01-27', type: 'FED', title: 'FOMC Rate Decision (Jan 2027)', impact: 'high', notes: 'First Federal Reserve policy meeting of 2027' },
    { id: 'evt-09', date: '2027-01-28', type: 'MACRO', title: 'Riksbank Monetary Policy Decision', impact: 'high', notes: 'First 2027 Riksbank policy rate decision' },
  ];

  const portfolio = [
    { id: 'pos-01', ticker: 'INVE-B.ST', name: 'Investor AB B', shares: 450, avgCost: 278.5, currency: 'SEK', notes: 'Core Swedish holding' },
    { id: 'pos-02', ticker: 'ATCO-A.ST', name: 'Atlas Copco A', shares: 350, avgCost: 172.0, currency: 'SEK', notes: 'Quality industrial compounder' },
    { id: 'pos-03', ticker: 'NVDA', name: 'NVIDIA Corp', shares: 120, avgCost: 118.4, currency: 'USD', notes: 'AI infrastructure leader' },
    { id: 'pos-04', ticker: 'MSFT', name: 'Microsoft Corp', shares: 35, avgCost: 405.0, currency: 'USD', notes: 'Cloud & enterprise AI' },
  ];

  const watchlist = [
    { id: 'wl-01', ticker: 'EVO.ST', name: 'Evolution AB', targetPrice: 900, currency: 'SEK', notes: 'Watching valuation & margin stability' },
    { id: 'wl-02', ticker: 'AAPL', name: 'Apple Inc', targetPrice: 215, currency: 'USD', notes: 'Waiting for pullback' },
    { id: 'wl-03', ticker: 'SAAB-B.ST', name: 'Saab AB B', targetPrice: 240, currency: 'SEK', notes: 'European defense tailwind' },
  ];

  return {
    entries,
    events,
    portfolio,
    watchlist,
    isSampleData: true,
    settings: {
      currency: 'Kr',
      benchmarks: ['OMXS30', 'Nasdaq'],
    },
  };
}
