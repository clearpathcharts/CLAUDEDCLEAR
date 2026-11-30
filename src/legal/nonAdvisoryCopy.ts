/**
 * Canonical non-advisory / educational-only legal phrasing.
 * Used by LegalFooter UI and Daily Ops auto-checks so production
 * (Docker image without /src) can still verify the sentence is shipped.
 */

/** Exact clause required by Daily Ops `auto_legal` (case-insensitive match). */
export const LEGAL_NON_ADVISORY_CLAUSE =
  "does not evaluate, alter, or advise on financial decisions";

/**
 * Crawlable one-line position. Describes the current product.
 * It is not a claim that every future service is exempt from regulation.
 */
export const PLATFORM_POSITION_SENTENCE =
  "ClearPath Trader is financial technology and market analytics software";

/**
 * Current-status regulatory description. Do not promise a permanent
 * exemption, and do not describe order routing that is not connected.
 */
export const CURRENT_REGULATORY_STATUS =
  "Clear Path Markets Science Corp. does not currently operate as a registered broker-dealer, securities exchange, investment adviser, or custodian, and does not currently hold customer funds or securities. No brokerage account is connected, and the site does not send orders. The company does not claim that its current services are exempt from every financial regulation. Any expansion into regulated activity would require a separate legal review before it is offered.";

/** Analytical outputs vs. a personal instruction to trade. */
export const ANALYTICAL_OUTPUT_NOTICE =
  "Charts, indicators, scanners, pattern notes, and calculators are mathematical and educational tools. They are not individualized instructions to buy, sell, or hold any security, currency, or commodity. Unless a separately authorized and regulated service says otherwise in writing, Clear Path Markets Science does not provide personalized investment recommendations, portfolio management, or discretionary account management.";

/** Full Legal Positioning blurb shown in the footer. */
export const LEGAL_POSITIONING_BLURB =
  `Clear Path Markets Science Corp. is a financial technology and market analytics software company. It provides market-data visualization, technical-analysis tools, and education, including user-controlled display settings. The system ${LEGAL_NON_ADVISORY_CLAUSE}.`;

export function legalNonAdvisoryClausePresent(text: string): boolean {
  return new RegExp(LEGAL_NON_ADVISORY_CLAUSE, "i").test(text);
}
