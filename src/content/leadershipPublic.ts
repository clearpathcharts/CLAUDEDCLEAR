/**
 * Public leadership copy — single source for /meet-the-board, schema, and board portal display.
 * Brent: first name only (clearance). No personal social URLs.
 */

export type PublicLeader = {
  id: string;
  /** Display on site and Person schema name */
  displayName: string;
  jobTitle: string;
  /** Optional second line (e.g. board) */
  roleLine?: string;
  imageUrl: string;
  bio: string;
  /** Stable schema @id fragment key */
  schemaKey: string;
  /** Internal board login key (must match BoardLoginTerminal codes) */
  boardLoginName?: string;
  /** Fine-tune object-cover when source art is waist-up or off-center */
  portraitObjectPosition?: string;
  /** Zoom within the portrait frame (1 = default) */
  portraitZoom?: number;
};

export const PUBLIC_LEADERS: PublicLeader[] = [
  {
    id: 'richard-floyd',
    displayName: 'Richard Anthony Floyd',
    jobTitle: 'Founder & Chief Executive Officer',
    imageUrl: '/team/richard-floyd.jpg',
    schemaKey: 'founder-richard-floyd',
    boardLoginName: 'Richard Anthony Floyd',
    bio: `Richard Anthony Floyd founded ClearPath Trader after more than twenty-five years studying and trading markets. Living with autism, ADHD, and the lasting effects of a traumatic brain injury (TBI), he built the chart-first platform he wished existed — less noise, more room for disciplined analysis, including neurodivergent-friendly design. He is a self-taught developer (no CS degree or venture team) and leads Clear Path Markets Science Corp. as founder and CEO. He personally owns the ClearPath code, domains, trademarks, logo, clothing line, and related brand assets used with ClearPathTrader.com; those assets are licensed to the company for use and are not assigned to the corporation. ClearPath is education and market intelligence, not a brokerage and not financial advice.`,
  },
  {
    id: 'brent',
    displayName: 'Brent',
    jobTitle: 'Chief Communications Officer',
    roleLine: 'Board of Directors · Not a founder · Zero shares',
    imageUrl: '/team/brent.jpg',
    portraitObjectPosition: '50% 18%',
    portraitZoom: 1.55,
    schemaKey: 'brent-cco',
    boardLoginName: 'Brent',
    bio: `Brent serves on the board of directors and leads communications as Chief Communications Officer. He is a board member only — not a founder and not an owner of ClearPath Trader, its source code, websites, domains, or company stock (zero shares; no options). His focus is clear, permission-based outreach to members — explaining the platform honestly, without hype — and keeping public messaging aligned with ClearPath’s educational mission.`,
  },
  {
    id: 'brian-weber',
    displayName: 'Brian Weber',
    jobTitle: 'CFO Advisor',
    roleLine: 'Board of Directors · Not a founder · Zero shares',
    imageUrl: '/team/brian-weber.jpg',
    schemaKey: 'brian-weber-cfo',
    boardLoginName: 'Brian Weber',
    bio: `Brian Weber serves as CFO advisor and board member to Clear Path Markets Science Corp., supporting budgeting, financial reporting, and operational finance guidance for ClearPath Trader’s education and analytics platform. He is not a founder and not an owner of the company, its source code, websites, domains, or stock (zero shares; no options). He advises the company; he does not provide investment advice to users and is not a registered investment adviser.`,
  },
  {
    id: 'sarah-weber',
    displayName: 'Sarah Weber, LSCSW',
    jobTitle: 'Behavioral Therapist · Board Member',
    roleLine: 'Board of Directors',
    imageUrl: '/team/sarah-weber.jpg',
    schemaKey: 'sarah-weber-board',
    // Public board page only until a portal passcode is issued.
    portraitObjectPosition: '50% 18%',
    bio: `Sarah Weber, LSCSW, serves on the board of Clear Path Markets Science Corp. As a licensed clinical social worker and behavioral therapist, she advises ClearPath Trader on how adults learn, retain, and apply information — so the platform adapts to the trader rather than forcing traders to adapt to a single “norm.” She does not provide investment advice.`,
  },
];

export function leaderById(id: string): PublicLeader | undefined {
  return PUBLIC_LEADERS.find((l) => l.id === id);
}

export const FOUNDER_LEADER = PUBLIC_LEADERS[0];
