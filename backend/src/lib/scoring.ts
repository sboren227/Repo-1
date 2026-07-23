import type { ScoringConfig } from '../db/schema';
import { DEFAULT_SCORING_CONFIG } from '../db/schema';

export interface LeadInput {
  timeInBusiness: string;
  monthlyRevenue: string;
  creditRange: string;
  equipmentType: string;
  equipmentCost: number;
}

export interface ScoreResult {
  tier: string;
  rateRange: { min: number; max: number };
  score: number;
}

export function scoreLead(
  inputs: LeadInput,
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): ScoreResult {
  const { weights, thresholds, rateRanges, creditScoreMapping, timeInBusinessMapping, revenueMapping } = config;

  // Map inputs to scores using the mapping tables
  const creditScore = creditScoreMapping[inputs.creditRange] ?? 50;
  const timeBusinessScore = timeInBusinessMapping[inputs.timeInBusiness] ?? 50;
  const revenueScore = revenueMapping[inputs.monthlyRevenue] ?? 50;

  // Equipment type scoring — heavier equipment = slightly higher score
  const equipmentTypeScores: Record<string, number> = {
    'construction': 85,
    'agriculture': 80,
    'manufacturing': 75,
    'transportation': 70,
    'medical': 65,
    'technology': 60,
    'office': 50,
    'other': 50,
  };
  const equipmentTypeScore = equipmentTypeScores[inputs.equipmentType.toLowerCase()] ?? 50;

  // Equipment cost scoring — higher cost = slightly lower due to risk, normalized
  const equipmentCostScore = inputs.equipmentCost > 500000 ? 30
    : inputs.equipmentCost > 250000 ? 50
    : inputs.equipmentCost > 100000 ? 70
    : inputs.equipmentCost > 50000 ? 85
    : 95;

  // Weighted score calculation
  const totalWeight = weights.timeInBusiness + weights.monthlyRevenue + weights.creditRange + weights.equipmentType + weights.equipmentCost;

  const weightedScore = totalWeight > 0
    ? (
        (timeBusinessScore * weights.timeInBusiness +
         revenueScore * weights.monthlyRevenue +
         creditScore * weights.creditRange +
         equipmentTypeScore * weights.equipmentType +
         equipmentCostScore * weights.equipmentCost) /
        totalWeight
      )
    : 50;

  // Round to whole number
  const score = Math.round(weightedScore);

  // Determine tier based on thresholds
  let tier: string;
  let rateRange: { min: number; max: number };

  if (score >= thresholds.tierA) {
    tier = 'A';
    rateRange = rateRanges.tierA;
  } else if (score >= thresholds.tierB) {
    tier = 'B';
    rateRange = rateRanges.tierB;
  } else if (score >= thresholds.tierC) {
    tier = 'C';
    rateRange = rateRanges.tierC;
  } else {
    tier = 'Decline';
    rateRange = { min: 0, max: 0 };
  }

  return { tier, rateRange, score };
}
