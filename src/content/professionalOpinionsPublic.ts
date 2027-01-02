/**
 * Public professional opinions — single source for
 * /professional-opinions-and-publications, crawler HTML, and schema.
 * Sarah Weber is an external professional. She is not a board member.
 * Copy is limited to credentials, photo, and opinion already published on this site.
 */

export const PROFESSIONAL_OPINIONS_PATH = '/professional-opinions-and-publications';
export const PROFESSIONAL_OPINIONS_TITLE = 'Professional opinions and publications';

export type ProfessionalOpinion = {
  id: string;
  displayName: string;
  /** Existing public professional title; never a board title */
  professionalTitle: string;
  credentialLine: string;
  imageUrl: string;
  photoWidth: number;
  photoHeight: number;
  photoAlt: string;
  quote: string;
  disclaimer: string;
};

/** Existing homepage quote and credentials; no new publications or wording. */
export const SARAH_WEBER_OPINION: ProfessionalOpinion = {
  id: 'sarah-weber',
  displayName: 'Sarah Weber, LSCSW',
  professionalTitle: 'Behavioral Therapist',
  credentialLine: 'Licensed clinical social worker',
  imageUrl: '/team/sarah-weber.jpg',
  photoWidth: 883,
  photoHeight: 1024,
  photoAlt: 'Sarah Weber, LSCSW, behavioral therapist',
  quote:
    'In many situations, I see people who struggle with focus and attention span, as well as cognitive retainability and execution of that information because many programs are designed to fit what they feel is the “norm”, but in all reality, there really isn’t a “norm”, because everyone learns things a little bit differently. What Clear Path Trader has designed has allowed the program to adapt to the trader instead of the trader adapting to the program.',
  disclaimer: 'She does not provide investment advice.',
};

export const PROFESSIONAL_OPINIONS: ProfessionalOpinion[] = [SARAH_WEBER_OPINION];

/** Existing publications by others, if the public site already lists any. Empty until such a list exists. */
export const EXISTING_PUBLICATIONS: Array<{ title: string; href?: string }> = [];
