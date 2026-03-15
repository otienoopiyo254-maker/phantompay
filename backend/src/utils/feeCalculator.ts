// Ported from Otieno2/PhantomPay with multi-tenant support

import { PremiumTier } from '../types';

export interface FeeRule {
  percent: number;
  fixed: number;
  cap?: number;
}

export function calculateP2PFee(amount: number): number {
  if (amount <= 100) return 0;

  let percent = 0;
  let fixed = 0;
  let cap = 0;

  if (amount <= 500) {
    percent = 0.01;
    fixed = 2;
    cap = 20;
  } else if (amount <= 1000) {
    percent = 0.009;
    fixed = 5;
    cap = 40;
  } else if (amount <= 5000) {
    percent = 0.0075;
    fixed = 7;
    cap = 80;
  } else if (amount <= 10000) {
    percent = 0.005;
    fixed = 10;
    cap = 150;
  } else if (amount <= 50000) {
    percent = 0.003;
    fixed = 15;
    cap = 300;
  } else {
    percent = 0.002;
    fixed = 20;
    cap = 600;
  }

  const rawFee = (amount * percent) + fixed;
  return Math.min(Math.round(rawFee), cap);
}

export function applyPremiumDiscount(baseFee: number, transactionType: string, premiumTier: PremiumTier): number {
  const discounts: Record<string, Record<string, number>> = {
    basic: { p2p: 0, withdrawal: 0, merchant_qr: 0 },
    plus: { p2p: 0.25, withdrawal: 0.30, merchant_qr: 0.25 },
    vip: { p2p: 0.50, withdrawal: 0.60, merchant_qr: 0.50 }
  };

  const discount = discounts[premiumTier]?.[transactionType] || 0;
  return Math.round(baseFee * (1 - discount));
}

const FEE_TABLE: Record<string, FeeRule | ((amount: number) => FeeRule)> = {
  send: (amount: number): FeeRule => {
    const fee = calculateP2PFee(amount);
    return { percent: 0, fixed: fee };
  },
  airtime: { percent: 0, fixed: 0 },
  data: { percent: 0, fixed: 0 },
  deposit: { percent: 0, fixed: 0 },
  withdrawal: { percent: 0.015, fixed: 20, cap: 250 },
  merchant_qr: (amount: number): FeeRule => {
    const baseFee = Math.min(amount * 0.0075 + 5, 50);
    return { percent: 0, fixed: baseFee };
  }
};

export function calculateFee(amount: number, transactionType: string, premiumTier: PremiumTier = 'basic'): number {
  const rule = FEE_TABLE[transactionType];
  if (!rule) return 0;

  const feeRule = typeof rule === 'function' ? rule(amount) : rule;
  let fee = (amount * feeRule.percent) + feeRule.fixed;

  if (feeRule.cap && fee > feeRule.cap) {
    fee = feeRule.cap;
  }

  fee = applyPremiumDiscount(fee, transactionType, premiumTier);
  return Math.round(fee * 100) / 100;
}

export function getFeeBreakdown(amount: number, transactionType: string, premiumTier: PremiumTier = 'basic') {
  const rule = FEE_TABLE[transactionType];
  if (!rule) {
    return { totalFee: 0, netAmount: amount, totalAmount: amount, premiumDiscount: 0 };
  }

  const feeRule = typeof rule === 'function' ? rule(amount) : rule;
  let baseFee = (amount * feeRule.percent) + feeRule.fixed;

  if (feeRule.cap && baseFee > feeRule.cap) {
    baseFee = feeRule.cap;
  }

  const finalFee = applyPremiumDiscount(baseFee, transactionType, premiumTier);
  const premiumDiscount = baseFee - finalFee;

  let netAmount = amount;
  let totalAmount = amount + finalFee;

  if (transactionType === 'withdrawal') {
    netAmount = amount - finalFee;
    totalAmount = amount;
  }

  return {
    totalFee: Math.round(finalFee * 100) / 100,
    netAmount: Math.round(netAmount * 100) / 100,
    totalAmount: Math.round(totalAmount * 100) / 100,
    premiumDiscount: Math.round(premiumDiscount * 100) / 100
  };
}

export function calculateSavingsInterest(
  principal: number,
  startDate: Date,
  lockPeriodMonths: number,
  annualRate: number
): { currentValue: number; earnedInterest: number; daysElapsed: number } {
  const now = new Date();
  const msPerDay = 1000 * 60 * 60 * 24;
  const daysElapsed = Math.floor((now.getTime() - startDate.getTime()) / msPerDay);
  const dailyRate = annualRate / 100 / 365;
  const earnedInterest = principal * dailyRate * daysElapsed;
  const currentValue = principal + earnedInterest;

  return {
    currentValue: Math.round(currentValue * 100) / 100,
    earnedInterest: Math.round(earnedInterest * 100) / 100,
    daysElapsed
  };
}

export function calculateEarlyWithdrawalPenalty(principal: number): number {
  return Math.round(principal * 0.05 * 100) / 100; // 5% penalty
}
