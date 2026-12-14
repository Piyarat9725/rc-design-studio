/**
 * Numerical root-finding solver for the Jackson-Moreland Alignment Chart
 * transcendental equations (ACI 318-19 Commentary R6.2.5 / R6.6.4.4.3).
 */

const INF_PSI_THRESHOLD = 1e5;

/**
 * Solves for effective length factor k for a Non-sway (braced) column.
 * Domain: k in [0.5, 1.0], x = pi / k in [pi, 2*pi].
 */
export function solveJacksonMorelandNonSway(psiAInput: number, psiBInput: number): number {
  const psiA = Math.max(0, psiAInput);
  const psiB = Math.max(0, psiBInput);

  // Special analytical boundary cases
  if (psiA < 1e-9 && psiB < 1e-9) return 0.5;
  if (psiA >= INF_PSI_THRESHOLD && psiB >= INF_PSI_THRESHOLD) return 1.0;

  // One end pinned (psi -> infinity)
  if (psiA >= INF_PSI_THRESHOLD || psiB >= INF_PSI_THRESHOLD) {
    const psiFinite = psiA >= INF_PSI_THRESHOLD ? psiB : psiA;
    // Divide equation by psiInf: (psiFinite / 4) * x^2 * sin(x) + 0.5 * (sin(x) - x * cos(x)) = 0
    const f = (x: number) =>
      (psiFinite / 4) * x * x * Math.sin(x) + 0.5 * (Math.sin(x) - x * Math.cos(x));
    let lo = Math.PI + 1e-7;
    let hi = 2 * Math.PI - 1e-7;
    for (let i = 0; i < 80; i++) {
      const mid = 0.5 * (lo + hi);
      if (f(mid) > 0) lo = mid;
      else hi = mid;
    }
    return Math.PI / (0.5 * (lo + hi));
  }

  // General case using singularity-free form:
  // g(x) = (psiA*psiB/4)*x^2*sin(x) + ((psiA+psiB)/2)*(sin(x)-x*cos(x)) + 2*(1-cos(x))/x - sin(x) = 0
  // g(pi) > 0, g(2*pi) < 0
  const g = (x: number) =>
    ((psiA * psiB) / 4) * x * x * Math.sin(x) +
    ((psiA + psiB) / 2) * (Math.sin(x) - x * Math.cos(x)) +
    (2 * (1 - Math.cos(x))) / x -
    Math.sin(x);

  let lo = Math.PI + 1e-8;
  let hi = 2 * Math.PI - 1e-8;

  for (let i = 0; i < 90; i++) {
    const mid = 0.5 * (lo + hi);
    if (g(mid) > 0) {
      lo = mid;
    } else {
      hi = mid;
    }
    if (hi - lo < 1e-12) break;
  }

  const xSol = 0.5 * (lo + hi);
  return Math.min(1.0, Math.max(0.5, Math.PI / xSol));
}

/**
 * Solves for effective length factor k for a Sway (unbraced) column.
 * Domain: k in [1.0, infinity), x = pi / k in (0, pi].
 */
export function solveJacksonMorelandSway(psiAInput: number, psiBInput: number): number {
  const psiA = Math.max(0, psiAInput);
  const psiB = Math.max(0, psiBInput);

  if (psiA < 1e-9 && psiB < 1e-9) return 1.0;
  if (psiA >= INF_PSI_THRESHOLD && psiB >= INF_PSI_THRESHOLD) return 100.0; // Unstable mechanism

  // One end pinned (psi -> infinity)
  if (psiA >= INF_PSI_THRESHOLD || psiB >= INF_PSI_THRESHOLD) {
    const psiFinite = psiA >= INF_PSI_THRESHOLD ? psiB : psiA;
    if (psiFinite < 1e-9) return 2.0; // Fixed-pinned sway
    // Divide by psiInf: psiFinite * x^2 * sin(x) - 6 * x * cos(x) = 0 -> psiFinite * x * sin(x) - 6 * cos(x) = 0
    const f = (x: number) => psiFinite * x * Math.sin(x) - 6 * Math.cos(x);
    let lo = 1e-7;
    let hi = Math.PI - 1e-7;
    for (let i = 0; i < 80; i++) {
      const mid = 0.5 * (lo + hi);
      if (f(mid) < 0) lo = mid;
      else hi = mid;
    }
    return Math.PI / (0.5 * (lo + hi));
  }

  // General singularity-free form:
  // g(x) = (psiA * psiB * x^2 - 36) * sin(x) - 6 * (psiA + psiB) * x * cos(x) = 0
  // For x -> 0+, g(x) < 0; at x = pi, g(pi) > 0
  const g = (x: number) =>
    (psiA * psiB * x * x - 36) * Math.sin(x) - 6 * (psiA + psiB) * x * Math.cos(x);

  let lo = 1e-7;
  let hi = Math.PI - 1e-8;

  for (let i = 0; i < 90; i++) {
    const mid = 0.5 * (lo + hi);
    if (g(mid) < 0) {
      lo = mid;
    } else {
      hi = mid;
    }
    if (hi - lo < 1e-12) break;
  }

  const xSol = 0.5 * (lo + hi);
  return Math.max(1.0, Math.PI / xSol);
}
