export const desktop = matchMedia("(min-width: 40rem)");

export function clamp(value: number): number {
	return Math.min(Math.max(value, 0), 1);
}

export function isDocumentAtBottom(): boolean {
	return scrollY + innerHeight >= document.documentElement.scrollHeight - 1;
}
