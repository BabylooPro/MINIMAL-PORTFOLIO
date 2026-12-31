export const desktop = matchMedia("(min-width: 40rem)");
export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

export const header = document.querySelector("header") as HTMLElement;
export const footer = document.querySelector("footer") as HTMLElement;
export const profile = document.querySelector<HTMLElement>("#profile");

export const clamp = (value: number): number => {
	return Math.min(Math.max(value, 0), 1);
};
