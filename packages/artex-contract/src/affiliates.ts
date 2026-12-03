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

/** Lifecycle of one commission line in the ledger. */
export const AFFILIATE_COMMISSION_STATUSES = [
  "pending",
  "eligible",
  "approved",
  "paid",
  "reversed",
  "disputed",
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
  /** Per-plan overrides of the default, when a product needs its own terms. */
  subscriptionByTier: Partial<Record<AffiliateEligibleTierId, AffiliateSubscriptionIncentive>>;
  nonprofit: {
    /** Commission is calculated on the verified non-profit price, never the list price. */
    commissionBase: "nonprofit_price";
    /** A customer discount on top of the non-profit price needs an admin's approval. */
    customerDiscountRequiresApproval: boolean;
  };
  pilot: {
    /** Paid once an approved pilot launches its first genuine program, per currency, minor units. */
    activationFeeMinor: Record<AffiliateCurrency, number>;
    /** Share of the converted pilot's first-year eligible net subscription revenue. */
    conversionCommissionPercent: number;
    /** How long after activation a conversion still earns, in months. */
    conversionWindowMonths: number;
    /** Most activation fees payable under this agreement; null for no cap. */
    maxActivations: number | null;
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
  /** Days a referral stays attributed before it converts. */
  attributionWindowDays: number;
  /** Last day new referrals are eligible (YYYY-MM-DD), or null for open-ended. */
  referralEligibleUntil: string | null;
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
export interface AffiliateRecord {
  uid: string;
  status: AffiliateStatus;
  referralCode: string;
  displayName: string | null;
  currentAgreementId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** The query parameter an Affiliate Referral Link carries. */
export const AFFILIATE_QUERY_PARAM = "aff";
