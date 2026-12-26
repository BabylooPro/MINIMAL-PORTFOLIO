import { isDesktopGesture } from "@/src/components/utils/behavior/pointer-mode";

export type Overlay = {
	panel: HTMLElement;
	root: HTMLElement;
	timer: number | undefined;
	trigger: HTMLButtonElement;
};

const hoverOpenDelay = 300;
const hoverCloseDelay = 150;

export function collectOverlays(name: string): Overlay[] {
	return [...document.querySelectorAll<HTMLElement>(`[data-${name}]`)].flatMap((root) => {
		const trigger = root.querySelector<HTMLButtonElement>(`[data-${name}-trigger]`);
		const panel = root.querySelector<HTMLElement>(`[data-${name}-panel]`);
		return trigger && panel ? [{ panel, root, timer: undefined, trigger }] : [];
	});
}

export function clearOverlayTimer(overlay: Overlay): void {
	clearTimeout(overlay.timer);
}

export function isOverlayEngaged({ root }: Overlay): boolean {
	return root.matches(":hover, :has(:focus-visible)");
}

function onDesktop(action: () => void): () => void {
	return () => { if (isDesktopGesture()) action() };
}

export function bindOverlayHover(overlay: Overlay, open: () => void, close: () => void): void {
	function schedule(action: () => void, delay: number): void {
		clearOverlayTimer(overlay);
		overlay.timer = setTimeout(action, delay);
	}

	const scheduleClose = onDesktop(() => schedule(() => { if (!isOverlayEngaged(overlay)) close() }, hoverCloseDelay));

	overlay.trigger.onpointerenter = onDesktop(() => schedule(open, hoverOpenDelay));
	overlay.trigger.onfocus = onDesktop(open);
	overlay.panel.onpointerenter = onDesktop(() => clearOverlayTimer(overlay));
	overlay.root.addEventListener("focusout", scheduleClose);
	overlay.root.onpointerleave = scheduleClose;
}
