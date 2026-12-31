export type NolakProductId = 'sheet' | 'bill' | 'text' | 'tax';

export interface ProductCardCopy {
  id: NolakProductId;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  accentHex: string;
  badgeTextHex: string;
  badgeBgHex: string;
  status: 'active' | 'coming_soon';
  ctaLabel: string;
  highlights: string[];
}

export interface MicrocopyFourTouchpoints {
  idleHeadline: string;
  idleDropHint: string;
  idlePrivacyNote: string;
  processingLabel: string;
  errorTitle: string;
  errorActionLabel: string;
  errorExamples: {
    corruptFile: string;
    emptyData: string;
    amountIssueTemplate: string;
    heicUnsupported?: string;
    missingFile?: string;
  };
  doneHeadlineTemplate: string;
  doneCtaLabel: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface LegalSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface NolakCopyBundle {
  brand: {
    name: string;
    endorsedByLabel: string;
    legalEntityFullName: string;
    legalEntityUrl: string;
    legalEntityDomainLabel: string;
    domain: string;
    zeroUploadBadge: string;
    shareZaloLabel: string;
    shareCopiedToast: string;
  };
  hero: {
    eyebrow: string;
    headline: string;
    subheadline: string;
    primaryCta: string;
    secondaryCta: string;
    trustPillars: { title: string; desc: string }[];
  };
  productCards: ProductCardCopy[];
  guides: {
    sheetTitle: string;
    sheetCaption: string;
    sheetSteps: { step: string; title: string; detail: string }[];
    billTitle: string;
    billCaption: string;
    billSteps: { step: string; title: string; detail: string }[];
  };
  sheetMicrocopy: MicrocopyFourTouchpoints;
  billMicrocopy: MicrocopyFourTouchpoints;
  faqItems: FaqItem[];
  privacyPolicy: {
    title: string;
    updatedAt: string;
    summary: string;
    endorsementLine: string;
    sections: LegalSection[];
  };
  termsOfUse: {
    title: string;
    updatedAt: string;
    summary: string;
    sections: LegalSection[];
  };
  aboutContent: {
    title: string;
    subtitle: string;
    endorsementStatement: string;
    missionParagraphs: string[];
    principles: { title: string; detail: string }[];
    contactLine: string;
  };
}
