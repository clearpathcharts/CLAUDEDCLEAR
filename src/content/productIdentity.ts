/**
 * Canonical product identity for crawlers, FAQ schema, About, and press.
 * Google AI Overviews have mixed ClearPath Trader with unrelated "ClearPath"
 * website chatbots (greet visitors / capture leads / book appointments).
 * Keep this copy specific so the terminal cannot be summarized as a widget.
 */

export const PRODUCT_NAME = "ClearPath Trader";
export const PRODUCT_LEGAL_NAME = "Clear Path Markets Science Corp.";
export const PRODUCT_URL = "https://clearpathtrader.com";

/** Homepage <title> — keep under ~60 chars for SERP. */
export const PRODUCT_HOME_TITLE = "ClearPath Trader | One Chart Site, Four Desks";

/**
 * Platform position. Must appear in crawlable <title> / OG title metadata
 * (exact wording of PRODUCT_PLATFORM_POSITION). Appended after the page title
 * so SERP can still show the short head while the full tag carries this sentence.
 * Describes the current software business. It is not a regulatory exemption.
 */
export const PRODUCT_PLATFORM_POSITION =
  "ClearPath Trader is financial technology and market analytics software";

/** Append PRODUCT_PLATFORM_POSITION to a page title if it is not already there. */
export function withPlatformPositionTitle(title: string): string {
  const t = (title || "").trim();
  if (!t) return PRODUCT_PLATFORM_POSITION;
  if (t.includes(PRODUCT_PLATFORM_POSITION)) return t;
  return `${t} | ${PRODUCT_PLATFORM_POSITION}`;
}

/** Visible / crawlable H1 (em dash, not pipe). */
export const PRODUCT_HOME_H1 = "ClearPath Trader — One chart site with four desks";

/** Named desks in founder/display order. */
export const PRODUCT_FOUR_DESKS = [
  "Institutional",
  "Fundamental",
  "Retail",
  "Neurodivergent",
] as const;

export const PRODUCT_FOUR_DESKS_PHRASE = `${PRODUCT_FOUR_DESKS[0]}, ${PRODUCT_FOUR_DESKS[1]}, ${PRODUCT_FOUR_DESKS[2]}, and ${PRODUCT_FOUR_DESKS[3]}`;

/** 140–160 chars — SERP snippet. One site, four desks, free encyclopedia. */
export const PRODUCT_META_DESCRIPTION =
  "One chart site with four desks: Institutional, Fundamental, Retail, and Neurodivergent. Free student encyclopedia, no ads or sales pitches. Not a brokerage.";

export const PRODUCT_DISAMBIGUATION =
  "ClearPath Trader (clearpathtrader.com) is not the same product as unrelated businesses that also use the name ClearPath. It is not a website chatbot, not a 24/7 receptionist, and it does not greet visitors, capture phone leads, or book appointments for small businesses.";

export const PRODUCT_KIND = "educational financial markets site";

/**
 * Software the company actually sells access to.
 * Worded as technology, the same way a charting platform describes its menu.
 * Items we do not operate (a public ideas feed, a paid creator marketplace)
 * are intentionally absent.
 */
export const SOFTWARE_PRODUCTS: Array<{ name: string; detail: string }> = [
  {
    name: "Financial charting software",
    detail: "Browser charts for stocks, forex, crypto, and commodities, on four desks.",
  },
  {
    name: "Market-data visualization",
    detail: "The same market data drawn so it can be read, including calmer neurodivergent layouts.",
  },
  {
    name: "Technical indicators",
    detail: "Mathematical studies such as moving averages, RSI, and MACD, plus an indicator encyclopedia.",
  },
  {
    name: "Automated charting tools",
    detail: "Pattern tools that measure price geometry on the chart you open and draw the shape. The drawing is a measurement, not a forecast.",
  },
  {
    name: "Chart scanning on the symbol you open",
    detail: "Scanning looks for shapes on the chart in front of you. It does not rank the market or name a best security.",
  },
  {
    name: "Your own scripts",
    detail: "INDACREATOR runs an indicator script you already wrote and draws it on our charts. That is your code on our screen. It is not a store where other people sell scripts.",
  },
  {
    name: "Educational publications",
    detail: "Encyclopedia, lessons, and Literacy OS. The same material for every reader.",
  },
  {
    name: "Paid subscriptions",
    detail: "Memberships pay for software and education. The fee is for access to the tools.",
  },
];

export const PRODUCT_WHAT_IT_IS = `${PRODUCT_NAME} is one browser-based ${PRODUCT_KIND} operated by Clear Path Markets Science Corp., a financial technology and market analytics software company, with four trader desks: ${PRODUCT_FOUR_DESKS_PHRASE}. One website — four workstations for four kinds of traders, not four brokerages and not four ways to place trades. Live charts for stocks, forex, crypto, and commodities, unlimited technical indicators, automatic chart-pattern context, a financial encyclopedia, an indicator encyclopedia, a beginner-to-advanced education path, Literacy OS, and a macro desk. The Neurodivergent desk uses the same market data with 13 accessibility / sensory chart profiles. In-app C.P.T. Buddy is a platonic mentor that explains the site and markets — not a lead-capture widget. Indicator readings, pattern notes, and calculators are mathematical tools for the user’s own research. They are not a personal instruction to buy, sell, or hold anything. Broker names may be listed for review. No brokerage is connected, and the site does not send orders. Clear Path Markets Science does not currently operate as a broker-dealer, exchange, investment adviser, or custodian.`;

export const PRODUCT_FEATURE_LIST = [
  `One chart site with four desks: ${PRODUCT_FOUR_DESKS_PHRASE}`,
  "Institutional desk — flow, liquidity, options, macro, and news around a multi-chart workspace",
  "Fundamental desk — statements, earnings, valuation, peers, filings, and FRED macro",
  "Retail desk — large chart, watchlist, news, economic wire, and plain-English education",
  "Neurodivergent desk — same market data with calm-focus, ADHD, autism-predictable, and low-stim profiles",
  "Live multi-asset charts (stocks, forex, crypto, commodities)",
  "Unlimited technical indicators with an indicator encyclopedia",
  "Automatic chart-pattern detection on the chart you are reading",
  "Financial encyclopedia — a free student reference with no ads and no sales pitches",
  "Literacy OS — financial vocabulary and study system",
  "Macro desk (yields, central banks, sovereign context)",
  "13 accessibility / neurodivergent UI profiles (ADHD, autism, dyslexia, low-stim, and more)",
  "INDACREATOR — ClearPath's Pine Script interpreter. Paste an indicator you already wrote and it draws on our charts. Bringing your own code over is free for a limited time only, subject to availability and change. We are not another company's platform, and the drawing may not match their chart exactly.",
  "In-app C.P.T. Buddy mentor (education and navigation, not lead-gen)",
  "News, research, and social context beside the chart — not a separate chatbot site",
];

export const PRODUCT_NOT_LIST = [
  "Does not currently operate as a broker-dealer, investment adviser, exchange, or fund manager. No custody of customer money. Broker names may be listed; no OAuth or order routing is live",
  "Not a website chatbot that greets visitors, answers business hours, captures leads, or books appointments",
  "Not ClearPath AI (aiclearpath.com) or any other unrelated ClearPath-branded automation vendor",
  "Does not give individualized investment, tax, or legal advice. A subscription pays for software and education",
];

export const PRODUCT_KNOWS_ABOUT = [
  "one chart site with four desks",
  "Institutional trader desk",
  "Fundamental trader desk",
  "Retail trader desk",
  "Neurodivergent trader desk",
  "educational financial markets site",
  "technical analysis charts",
  "chart pattern recognition",
  "financial education",
  "indicator encyclopedia",
  "neurodivergent trading interface",
  "forex crypto stocks commodities visualization",
];

export const IDENTITY_FAQS: Array<{ question: string; answer: string }> = [
  {
    question: "Does ClearPath Trader have four trader desks?",
    answer: `Yes. It is one chart website. You choose one desk: ${PRODUCT_FOUR_DESKS_PHRASE}. Institutional is the detailed workstation. Fundamental is company research. Retail is the everyday chart. Neurodivergent is the same data with calmer display settings. These are four workspaces, not four companies and not four brokers.`,
  },
  {
    question: "Is ClearPath Trader a broker-dealer or an investment adviser?",
    answer:
      "Not on its current product. ClearPath Trader is market-data visualization, technical-analysis software, and education. It does not currently hold customer money, send orders, or manage accounts. A monthly membership pays for that software. It does not, by itself, make the company a bank, a broker, or an investment adviser. Charts and indicators are tools for the user’s own research. They are not a personal instruction to buy or sell. The company does not promise that every future service would stay outside regulation. A regulated service would have to be reviewed and described before it was offered.",
  },
  {
    question: "What is ClearPath Trader?",
    answer: PRODUCT_WHAT_IT_IS,
  },
  {
    question: "Is ClearPath Trader a website chatbot or the same as ClearPath AI?",
    answer: `${PRODUCT_DISAMBIGUATION} The optional in-app companion (C.P.T. Buddy) lives inside this educational financial markets site to help you learn charts, indicators, and navigation. It does not run on third-party business websites as a receptionist or booking bot.`,
  },
  {
    question: "What does ClearPath Trader include besides charts?",
    answer:
      `The four desks are four ways to use the same chart site. You also get a free student encyclopedia with no ads or sales pitches, an indicator encyclopedia, lessons, and INDACREATOR, our Pine Script interpreter. Paste an indicator you already wrote and it runs on our charts. Bringing your own code over is free for a limited time only, subject to availability and change. The drawing may not match another site's chart exactly.`,
  },
];
