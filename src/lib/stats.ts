export function wilsonLower(approved: number, total: number, z = 1.96): number {
  if (total === 0) return 0;
  const p = approved / total;
  const denominator = 1 + (z * z) / total;
  const centre = p + (z * z) / (2 * total);
  const spread = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * total)) / total);
  return Math.max(0, (centre - spread) / denominator);
}
