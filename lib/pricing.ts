// Prix en dollars par million de tokens (tarifs API Anthropic).
const PRICES: Record<string, { input: number; output: number; cacheRead: number }> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01 },
};

export function costUsd(
  model: string,
  u: { input: number; output: number; cacheRead: number; cacheWrite: number },
): number {
  const p = PRICES[model] ?? PRICES["claude-opus-5-5"];
  const m = 1_000_000;
  // Écriture en cache : ~1,25x le prix d'entrée.
  return (
    (u.input * p.input) / m +
    (u.output * p.output) / m +
    (u.cacheRead * p.cacheRead) / m +
    (u.cacheWrite * p.input * 1.25) / m
  );
}
