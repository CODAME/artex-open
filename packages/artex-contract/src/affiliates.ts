/**
 * ARTEX Affiliate Program — the shapes the creator app and the platform API
 * share (docs/affiliate-program.md).
 *
 * Vocabulary is fixed (owner decision, Bruno, 2026-12-03):
 * - "affiliate" is the technical term everywhere. "Partner" is reserved for
 *   strategic, institutional, technology and cultural relationships.
 * - "Founding Affiliate" is an AGREEMENT designation, never a role or a
 *   permission level. An affiliate is any ARTEX account (artist, curator,
 *   collector, org admin) that holds an affiliate record.
 *
 * Commercial terms are configuration, carried on a versioned agreement per
 * affiliate. Nothing in code names a person or hardcodes their percentages:
 * the templates below are starting points an admin copies and edits.
 *
 * The money math (incentive split, commission rounding) is NOT here. It runs
 * only on the server (`.services/artex-platform-api/affiliateTerms.mjs`), and
 * the client shows the numbers the server computed, so there is one
 * implementation of every amount anyone is paid.
 */

/** Lifecycle of an affiliate record. */
export const AFFILIATE_STATUSES = ["invited", "active", "suspended", "terminated"] as const;
export type AffiliateStatus = (typeof AFFILIATE_STATUSES)[number];

/** Agreement designations. New ones are added here, not as new architecture. */
export const AFFILIATE_AGREEMENT_TYPES = ["founding", "standard", "custom"] as const;
export type AffiliateAgreementType = (typeof AFFILIATE_AGREEMENT_TYPES)[number];

/** Lifecycle of one agreement version. Accepted versions are immutable. */
export const AFFILIATE_AGREEMENT_STATUSES = ["proposed", "accepted", "superseded", "withdrawn"] as const;
export type AffiliateAgreementStatus = (typeof AFFILIATE_AGREEMENT_STATUSES)[number];

/**
 * Lifecycle of one commission line in the ledger, as the server writes it
 * (`affiliateLedger.mjs`): `pending` until approvable after the hold, `held`
 * until an admin releases or reverses it, `disputed` while a chargeback is
 * open, `approved` → `in_settlement` → `paid`, or `reversed`.
 */
export const AFFILIATE_COMMISSION_STATUSES = [
  "pending",
  "held",
  "disputed",
  "approved",
  "in_settlement",
  "paid",
  "reversed",
] as const;
export type AffiliateCommissionStatus = (typeof AFFILIATE_COMMISSION_STATUSES)[number];

/** Self-serve plans an affiliate subscription incentive can cover. */
export type AffiliateEligibleTierId = "studio" | "stage" | "collection";
export type AffiliateBillingPeriod = "monthly" | "annual";
export type AffiliateCurrency = "eur" | "usd";
export type AffiliateCustomerCategory = "organization" | "individual" | "nonprofit";

/**
 * The flexible subscription incentive: one budget, split between a customer
 * discount the affiliate chooses and the affiliate's commission.
 *
 * For an eligible price P and a chosen discount d (both excluding tax):
 *   customer discount = P × d
 *   affiliate commission = P × (budget − d)
 *   ARTEX retained = P − discount − commission  (before costs; never "profit")
 */
export interface AffiliateSubscriptionIncentive {
  /** Whole percent of the eligible price shared between discount and commission. */
  incentiveBudgetPercent: number;
  /** The largest customer discount the affiliate may offer, whole percent. */
  maxCustomerDiscountPercent: number;
  /** How long the customer discount lasts, in months from the first payment. */
  discountDurationMonths: number;
  /** How long payments earn commission, in months from the first payment. */
  commissionDurationMonths: number;
  /** Commission on renewals after the commission duration, whole percent. */
  renewalCommissionPercent: number;
  /**
   * The least share of the payment ARTEX keeps, whole percent. Never below
   * the platform floor (30) or the product's estimated delivery cost; the
   * budget plus this cannot exceed 100.
   */
  minimumRetainedPercent: number;
}

/** The two pilot milestones, in order. Activation must be approved before adoption pays. */
export const AFFILIATE_PILOT_MILESTONE_KEYS = ["activation", "adoption"] as const;
export type AffiliatePilotMilestoneKey = (typeof AFFILIATE_PILOT_MILESTONE_KEYS)[number];

export interface AffiliatePilotMilestoneTerms {
  /** Paid once per pilot when the milestone is approved, per currency, minor units. */
  amountMinor: Record<AffiliateCurrency, number>;
  /** Default days from pilot approval to reach the milestone; the approval may set its own. */
  defaultDeadlineDays: number;
}

/**
 * What a pilot objective measures. Automatic metrics are read from ARTEX's
 * own records; `manual` objectives are met only by evidence an admin approves.
 */
export const AFFILIATE_PILOT_METRICS = [
  /** Public, active programs holding at least one accepted work by an artist outside the org's team. */
  "programs_published",
  /** Distinct artists (not the org's team, not the affiliate) with an accepted work since approval. */
  "artists_participating",
  /** Works accepted into the org's programs since approval, same exclusions. */
  "works_accepted",
  /** Public, published event galleries. */
  "events_published",
  /** Displays reporting in, from the daily installation count. */
  "displays_active",
  /** Broadcasts sent since approval. */
  "broadcasts_sent",
  /** Met only by evidence an admin approves. */
  "manual",
] as const;
export type AffiliatePilotMetric = (typeof AFFILIATE_PILOT_METRICS)[number];

export interface AffiliatePilotObjective {
  id: string;
  metric: AffiliatePilotMetric;
  /** Reach at least this many (1 for a manual objective). */
  target: number;
  /** What it means, in words the org and the affiliate both agreed to. */
  label: string;
}

export interface AffiliateAgreementTerms {
  /** Schema version of this object, for readers of old agreements. */
  schemaVersion: 1;
  eligibleTierIds: AffiliateEligibleTierId[];
  eligibleBillingPeriods: AffiliateBillingPeriod[];
  eligibleCustomerCategories: AffiliateCustomerCategory[];
  currencies: AffiliateCurrency[];
  /** The default subscription incentive. */
  subscription: AffiliateSubscriptionIncentive;
  /**
   * Overrides of the default by plan and/or customer category. The most
   * specific match wins: plan + category, then plan, then category.
   */
  subscriptionOverrides: Array<{
    tierId: AffiliateEligibleTierId | null;
    customerCategory: AffiliateCustomerCategory | null;
    incentive: AffiliateSubscriptionIncentive;
  }>;
  nonprofit: {
    /** Commission is calculated on the verified non-profit price, never the list price. */
    commissionBase: "nonprofit_price";
    /** A customer discount on top of the non-profit price needs an admin's approval. */
    customerDiscountRequiresApproval: boolean;
  };
  /**
   * Free pilot organizations: two milestone payments, then a share of the
   * first paid year. Amounts here are the agreement's defaults; the amounts,
   * objectives and deadlines actually owed are fixed on each pilot when an
   * admin approves it (docs/affiliate-program.md, "Pilots").
   */
  pilot: {
    milestones: Record<AffiliatePilotMilestoneKey, AffiliatePilotMilestoneTerms>;
    /** Share of the converted pilot's first-year eligible net subscription revenue. Not stacked on `subscription`. */
    conversionCommissionPercent: number;
    /** Months after conversion that earn that share; absent on agreements made before the field (12). */
    conversionCommissionMonths?: number;
    /** Default length of the free pilot licence, in days; each approval may set its own. */
    defaultLicenceDays: number;
    /** How long after the pilot licence ends a conversion still earns, in months. */
    conversionEligibilityMonthsAfterPilot: number;
    /** Most pilots an admin may approve under this agreement; null for no cap. */
    maxApprovedPilots: number | null;
  };
  complete: {
    /** Share of first-year eligible net software licence revenue. */
    softwareLicenceCommissionPercent: number;
    commissionDurationMonths: number;
  };
  installation: {
    /** Share of the brokerage fee ARTEX earns, never of the contract value. */
    brokerageFeeSharePercent: number;
  };
  /**
   * Share of what ARTEX collects, excluding tax, under a referred customer's
   * ARTEX Productions or venue installation contract. Paid by hand. Absent on
   * agreements made before the field (0).
   */
  productions?: {
    contractValueCommissionPercent: number;
  };
  /** Days a referral stays attributed before it converts. */
  attributionWindowDays: number;
  /** Last day new referrals are eligible (YYYY-MM-DD), or null for open-ended. */
  referralEligibleUntil: string | null;
  /**
   * Last day of the agreement (YYYY-MM-DD), or null when it runs until ended.
   * Never before `referralEligibleUntil`. Referrals registered before it stay
   * protected opportunities through their own attribution window.
   */
  agreementEndsOn: string | null;
  /** When the commercial terms are next reviewed (YYYY-MM-DD), or null. */
  commercialReviewOn: string | null;
  /** Optional ceilings on what this agreement can cost ARTEX, per currency, minor units. */
  caps: {
    totalCommissionMinor: Partial<Record<AffiliateCurrency, number>> | null;
    totalCustomerDiscountMinor: Partial<Record<AffiliateCurrency, number>> | null;
  };
  settlement: {
    cycle: "monthly";
    /** Payouts are approved and paid by a person. Automated payouts are not built. */
    method: "manual_admin_approved";
    /**
     * Refunds and chargebacks reverse commission not yet paid. Commission
     * already paid is recovered from the next settlement when the refund
     * lands within `clawbackPaidWithinDays` of the payment.
     */
    refundPolicy: { clawbackPaidWithinDays: number; method: "offset_next_settlement" };
  };
  exclusivity: "none";
  /** The legal entity that contracts with and pays the affiliate. Required before proposing. */
  contractingEntity: string | null;
}

export interface AffiliateAgreementTemplate {
  id: string;
  type: AffiliateAgreementType;
  name: string;
  terms: AffiliateAgreementTerms;
}

/** The program's default terms, edited in admin; `saved` is false while the built-in starting terms apply. */
export interface AffiliateProgramDefaults {
  terms: AffiliateAgreementTerms;
  saved: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
}

/** One version of one affiliate's agreement, as the API returns it. */
export interface AffiliateAgreement {
  agreementId: string;
  affiliateUid: string;
  version: number;
  templateId: string;
  type: AffiliateAgreementType;
  name: string;
  status: AffiliateAgreementStatus;
  terms: AffiliateAgreementTerms;
  /** SHA-256 of the canonical terms JSON; acceptance names it. */
  termsHash: string;
  proposedAt: string;
  proposedBy: string;
  acceptedAt: string | null;
}

/** An affiliate record, as the API returns it to the affiliate or an admin. */
/**
 * How a termination treats what the affiliate registered before it.
 * `without_cause`: open referrals stay protected and still earn when they
 * convert inside their window. `for_cause`: open referrals end. Either way,
 * commission already earned stays on record (reversible only by an audited
 * admin action), and discounts customers already accepted run their term.
 */
export const AFFILIATE_TERMINATION_MODES = ["without_cause", "for_cause"] as const;
export type AffiliateTerminationMode = (typeof AFFILIATE_TERMINATION_MODES)[number];

export interface AffiliateRecord {
  uid: string;
  status: AffiliateStatus;
  /** Set when terminated. */
  terminationMode?: AffiliateTerminationMode | null;
  referralCode: string;
  displayName: string | null;
  currentAgreementId: string | null;
  /**
   * Set when an admin confirmed the payee and tax paperwork is on file outside
   * ARTEX; null or absent until then, and no settlement is paid meanwhile.
   */
  payee?: { readyAt: string; readyBy: string; note: string } | null;
  createdAt: string;
  updatedAt: string;
}

/** The query parameter an Affiliate Referral Link carries. */
export const AFFILIATE_QUERY_PARAM = "aff";

/* ---- Admin views (Affiliate Management, #7547) ------------------------- */

/** What produced a ledger entry. */
export type AffiliateCommissionKind = "subscription" | "pilot_conversion" | "pilot_milestone" | "clawback";

/** One historical step on a ledger entry or a pilot milestone. */
export interface AffiliateHistoryStep {
  at: string;
  by: string;
  action: string;
  note?: string | null;
  reason?: string | null;
}

/** One ledger entry, as an admin sees it. Amounts are integer minor units. */
export interface AffiliateCommissionEntry {
  commissionId: string;
  affiliateUid: string;
  source: {
    kind: AffiliateCommissionKind;
    customerKey?: string | null;
    orgId?: string | null;
    invoiceId?: string | null;
    milestone?: AffiliatePilotMilestoneKey | null;
    ofCommissionId?: string | null;
  };
  currency: AffiliateCurrency;
  amountMinor: number;
  reversedMinor?: number;
  status: AffiliateCommissionStatus;
  holdReason?: string | null;
  /** When a pending entry may first be approved. */
  eligibleAt?: string | null;
  settlementId: string | null;
  approvedAt: string | null;
  paidAt: string | null;
  createdAt: string;
  history: AffiliateHistoryStep[];
}

/** A monthly batch of approved entries for one affiliate and currency. Paid by hand. */
export interface AffiliateSettlement {
  settlementId: string;
  affiliateUid: string;
  /** YYYY-MM */
  period: string;
  currency: AffiliateCurrency;
  status: "approved" | "paid";
  totalMinor: number;
  lines: Array<{ commissionId: string; kind: AffiliateCommissionKind | null; amountMinor: number }>;
  createdAt: string;
  paidAt: string | null;
  paymentReference: string | null;
  /** Absent or "transfer" for a manual transfer; "artex_credit" when paid as ARTEX credit. */
  paymentMethod?: "transfer" | "artex_credit";
  /** Where the credit went, when paid as ARTEX credit. */
  credit?: { entryId: string; holderType: "user" | "org"; holderId: string };
}

/** Who receives a settlement paid as ARTEX credit: the affiliate, or an org they own. */
export type AffiliateCreditHolder = { holderType: "user" } | { holderType: "org"; holderId: string };

/** Unpaid and paid totals per currency. */
export type AffiliateCommissionTotals = Partial<Record<AffiliateCurrency, { unpaidMinor: number; paidMinor: number }>>;

export interface AffiliateOffer {
  offerId: string;
  code: string;
  tierIds: AffiliateEligibleTierId[];
  billingPeriods: AffiliateBillingPeriod[];
  discountPercent: number;
  expiresAt: string | null;
  maxRedemptions: number | null;
  redemptions: number;
  active: boolean;
  label: string | null;
  createdAt: string;
}

/** How a customer came to be attributed to an affiliate. */
export type AffiliateAttributionSource = "link" | "manual" | "pilot";

export interface AffiliateAttribution {
  /** `org_<id>` or `user_<id>`. */
  customerKey: string;
  affiliateUid: string;
  source: AffiliateAttributionSource;
  offerId: string | null;
  attributedAt: string;
  expiresAt: string;
  convertedAt: string | null;
}

export interface AffiliateAuditEntry {
  affiliateUid: string;
  actorUid: string;
  action: string;
  at: string;
  detail?: Record<string, unknown> | null;
}

export type AffiliatePilotMilestoneStatus = "open" | "met" | "approved" | "expired";

export interface AffiliatePilotMeasuredObjective extends AffiliatePilotObjective {
  evidenceRequired?: boolean;
  /** Null for a manual objective. */
  value?: number | null;
  met?: boolean | null;
}

export interface AffiliatePilotMilestone {
  amountMinor: number;
  deadline: string;
  status: AffiliatePilotMilestoneStatus;
  objectives: AffiliatePilotMeasuredObjective[];
  measured: { at: string; objectives: AffiliatePilotMeasuredObjective[] } | null;
  evidence: Array<{ at: string; objectiveId: string | null; note: string; url: string | null; byRole?: string }>;
  history: AffiliateHistoryStep[];
}

/** A free pilot organization, as an admin sees it (measured on read). */
export interface AffiliatePilot {
  orgId: string;
  affiliateUid: string;
  currency: AffiliateCurrency;
  status: "active" | "converted" | "ended";
  approvedAt: string;
  strategicJustification: string;
  conversionPlan: string;
  licence: { startsAt: string; endsAt: string };
  budgetMinor: number;
  paidMilestonesMinor: number;
  milestones: Record<AffiliatePilotMilestoneKey, AffiliatePilotMilestone>;
  conversion: { commissionPercent: number; windowEndsAt: string; convertedAt: string | null };
}

/** Everything the admin detail view loads for one affiliate. */
export interface AffiliateAdminDetail {
  affiliate: AffiliateRecord;
  agreements: AffiliateAgreement[];
  audit: AffiliateAuditEntry[];
  offers: AffiliateOffer[];
  attributions: AffiliateAttribution[];
  pilots: AffiliatePilot[];
}

/** The affiliate's ledger and settlements, for the admin detail view. */
export interface AffiliateAdminLedger {
  commissions: AffiliateCommissionEntry[];
  settlements: AffiliateSettlement[];
  totals: AffiliateCommissionTotals;
}

/* ---- Exposure limits (#7556) ------------------------------------------- */

export type AffiliateExposureMeasure = "commission" | "discount";

/**
 * One measure's exposure, integer minor units. `actualMinor`: already cost
 * (approved or paid commission; discount given). `committedMinor`: promised
 * on top (unapproved ledger entries, converted customers' remaining first
 * year, active pilots' unpaid budget, open offers). Null when unbounded: an
 * open offer with no use limit.
 */
export interface AffiliateExposureFigures {
  actualMinor: number | null;
  committedMinor: number | null;
  totalMinor: number | null;
  /** Commission only: what the ledger records, the figure an invoice is checked against. */
  recordedMinor?: number | null;
}

export type AffiliateExposure = Record<AffiliateCurrency, Record<AffiliateExposureMeasure, AffiliateExposureFigures>>;

/** Per currency; null means no limit. */
export type AffiliateExposureLimits = Record<AffiliateCurrency, Record<AffiliateExposureMeasure, number | null>>;

/** Program-level limits, plus the single-commitment size that always needs an admin. */
export type AffiliateProgramLimits = Record<AffiliateCurrency, {
  commission: number | null;
  discount: number | null;
  largeCommitment: number | null;
}>;

/**
 * An admin's exception for one affiliate. `headroom` lifts both the
 * affiliate's and the program's limit by the amount; `large_commitment`
 * approves one offer promising up to the amount, once.
 */
export interface AffiliateExposureException {
  exceptionId: string;
  affiliateUid: string;
  kind: "headroom" | "large_commitment";
  currency: AffiliateCurrency;
  measure: AffiliateExposureMeasure;
  amountMinor: number;
  reason: string;
  createdBy: string;
  createdAt: string;
  usedAt: string | null;
  usedFor: string | null;
}

export interface AffiliateExposureView {
  exposure: AffiliateExposure;
  program: AffiliateExposure;
  affiliateLimits: AffiliateExposureLimits;
  programLimits: AffiliateProgramLimits;
  headroom: AffiliateExposureLimits;
  exceptions: AffiliateExposureException[];
}

export interface AffiliateProgramExposureView {
  exposure: AffiliateExposure;
  limits: AffiliateProgramLimits;
}
