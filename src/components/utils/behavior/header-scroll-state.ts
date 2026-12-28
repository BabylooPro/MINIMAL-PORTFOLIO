export const desktop = matchMedia("(min-width: 40rem)");
export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

export function clamp(value: number): number {
	return Math.min(Math.max(value, 0), 1);
}
