import type { Finding, RiskIndicatorInput, RiskLevel, Severity } from '../../contracts/index.js';
import { daysBetween } from '../../lib/dates.js';

/** One contributing risk factor and its weight in the 0-100 score. */
export interface RiskFactor {
  factor: string;
  weight: number;
  detail: string;
}

/** Score weights. Kept as data so they can be versioned and reviewed by risk owners. */
export const RISK_WEIGHTS = {
  SANCTIONS_POTENTIAL_MATCH: 40,
  PEP: 30,
  ADVERSE_MEDIA: 25,
  COUNTRY_RISK_HIGH: 30,
  COUNTRY_RISK_MEDIUM: 10,
  CASH_INTENSIVE: 15,
  TURNOVER_INCOME_MISMATCH: 15,
  OPAQUE_OWNERSHIP: 15,
  NEWLY_INCORPORATED: 10,
} as const;

/** Score at which the risk level becomes MEDIUM or HIGH. */
export const RISK_THRESHOLDS = { MEDIUM: 25, HIGH: 50 } as const;
/** Company ownership disclosed below this percentage counts as opaque ownership. */
export const MIN_DISCLOSED_OWNERSHIP_PCT = 75;

/**
 * Weighted risk score from screening and profile indicators. A confirmed sanctions match is
 * PROHIBITED regardless of score.
 */
export function scoreRisk(input: RiskIndicatorInput): { level: RiskLevel; score: number; factors: RiskFactor[] } {
  const { riskIndicators: r, employment, company, customerType, referenceDate } = input;

  // Hard stop — no score can offset a confirmed sanctions match.
  if (r.sanctionsScreening === 'CONFIRMED_MATCH') {
    return {
      level: 'PROHIBITED',
      score: 100,
      factors: [{ factor: 'SANCTIONS_CONFIRMED_MATCH', weight: 100, detail: 'Sanctions screening returned a confirmed match' }],
    };
  }

  const factors: RiskFactor[] = [];
  const add = (factor: keyof typeof RISK_WEIGHTS, detail: string) =>
    factors.push({ factor, weight: RISK_WEIGHTS[factor], detail });

  if (r.sanctionsScreening === 'POTENTIAL_MATCH') add('SANCTIONS_POTENTIAL_MATCH', 'Potential sanctions match requires disambiguation');
  if (r.pepStatus) add('PEP', 'Applicant or related party is a politically exposed person');
  if (r.adverseMedia) add('ADVERSE_MEDIA', 'Adverse media screening hit');
  if (r.countryRisk === 'HIGH') add('COUNTRY_RISK_HIGH', 'High-risk country exposure');
  if (r.countryRisk === 'MEDIUM') add('COUNTRY_RISK_MEDIUM', 'Medium-risk country exposure');
  if (r.cashIntensive) add('CASH_INTENSIVE', 'Cash-intensive activity');

  if (customerType !== 'COMPANY' && employment.annualIncome > 0 && r.expectedMonthlyTurnover * 12 > employment.annualIncome * 3) {
    add('TURNOVER_INCOME_MISMATCH', 'Expected annual turnover exceeds 3x declared income');
  }

  if (company) {
    const disclosed = company.beneficialOwners.reduce((sum, o) => sum + o.ownershipPct, 0);
    if (disclosed < MIN_DISCLOSED_OWNERSHIP_PCT) {
      add('OPAQUE_OWNERSHIP', `Only ${disclosed}% of ownership disclosed (minimum ${MIN_DISCLOSED_OWNERSHIP_PCT}%)`);
    }
    if (daysBetween(company.incorporationDate, referenceDate) < 365) {
      add('NEWLY_INCORPORATED', 'Company incorporated less than 12 months ago');
    }
  }

  const score = Math.min(99, factors.reduce((s, f) => s + f.weight, 0));
  const level: RiskLevel = score >= RISK_THRESHOLDS.HIGH ? 'HIGH' : score >= RISK_THRESHOLDS.MEDIUM ? 'MEDIUM' : 'LOW';
  return { level, score, factors };
}

const severityFor = (weight: number): Severity => (weight >= 40 ? 'CRITICAL' : weight >= 25 ? 'HIGH' : weight >= 15 ? 'MEDIUM' : 'LOW');

/** Turn risk factors into findings, with severity derived from each factor's weight. */
export const riskFindings = (factors: RiskFactor[]): Finding[] =>
  factors.map((f) => ({ code: f.factor, severity: severityFor(f.weight), message: f.detail }));
