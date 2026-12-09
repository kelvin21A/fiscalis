import { simplesSchema, simulationSchema } from './fiscal-schemas';
import type { z } from 'zod';
export const simplesSource = 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm';
// LC 123/2006, annexes I–V, LC 155/2016, effective 2018-01-01.
// Only ordinary, unsegregated domestic receipts, established companies, <=3.6m.
export const simplesTables = {
  I: [[180000,400,0],[360000,730,5940],[720000,950,13860],[1800000,1070,22500],[3600000,1430,87300]],
  II: [[180000,450,0],[360000,780,5940],[720000,1000,13860],[1800000,1120,22500],[3600000,1470,85500]],
  III: [[180000,600,0],[360000,1120,9360],[720000,1350,17640],[1800000,1600,35640],[3600000,2100,125640]],
  IV: [[180000,450,0],[360000,900,8100],[720000,1020,12420],[1800000,1400,39780],[3600000,2200,183780]],
  V: [[180000,1550,0],[360000,1800,4500],[720000,1950,9900],[1800000,2050,17100],[3600000,2300,62100]],
} as const;
const scaled = (value: string, digits: number) => {
  const [whole = '0', fraction = ''] = value.split('.');
  return BigInt(whole) * 10n ** BigInt(digits) + BigInt(fraction.padEnd(digits,'0'));
};
const roundRatio = (numerator: bigint, denominator: bigint) => (numerator + denominator / 2n) / denominator;
const decimal = (cents: bigint) => `${cents / 100n}.${String(cents % 100n).padStart(2,'0')}`;
export function calculateExplicit(input: z.input<typeof simulationSchema>) {
  const data = simulationSchema.parse(input);
  const base = roundRatio((scaled(data.revenue,2)-scaled(data.exclusions,2)) * (1000000n-scaled(data.reduction,4)),1000000n);
  const gross = roundRatio(base * scaled(data.rate,4),1000000n);
  const due = gross-scaled(data.credits,2);
  return { base: decimal(base), gross: decimal(gross), due: decimal(due<0n?0n:due) };
}
export function calculateSimples(input: z.input<typeof simplesSchema>) {
  const data = simplesSchema.parse(input);
  const rbt = scaled(data.rbt12,2);
  const payroll = scaled(data.payroll12,2);
  const annex = data.factorR ? (payroll * 100n >= rbt * 28n ? 'III' : 'V') : data.annex;
  const index = simplesTables[annex].findIndex(([limit]) => rbt <= BigInt(limit)*100n);
  const bracket = simplesTables[annex][index];
  if (!bracket) throw new Error('Faixa não suportada.');
  const [, rate, deduction] = bracket;
  const numerator = rbt * BigInt(rate) - BigInt(deduction)*100n*10000n;
  const base = scaled(data.revenue,2)-scaled(data.exclusions,2);
  const due = roundRatio(base * numerator, rbt * 10000n);
  return { annex, bracket: index+1, nominalPercent: rate/100, deduction: deduction.toFixed(2), effectivePercent: Number(numerator)/Number(rbt)/100, base: decimal(base), due: decimal(due), factorRPercent: Number(payroll*100n)/Number(rbt) };
}