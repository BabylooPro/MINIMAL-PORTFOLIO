import { isDesktopGesture, onPointerModeChange } from "@/src/components/utils/behavior/pointer-mode";

const hoverOpenDelay = 300;
const hoverCloseDelay = 150;

function onDesktop(action: () => void): () => void {
	return () => { if (isDesktopGesture()) action() };
}

function schedule(cancel: () => void, action: () => void, delay: number): number {
	cancel();
	return setTimeout(action, delay);
}

export function bindOverlays(
	name: "tooltip" | "popover",
	setup: (root: HTMLElement, trigger: HTMLButtonElement, panel: HTMLElement, cancel: () => void) => {
		open: () => void;
		close: () => void;
		reset: () => void;
	} | undefined,
): void {
	for (const root of document.querySelectorAll<HTMLElement>(`[data-${name}]`)) {
		const trigger = root.querySelector<HTMLButtonElement>(`[data-${name}-trigger]`);
		const panel = root.querySelector<HTMLElement>(`[data-${name}-panel]`);
		if (!trigger || !panel) continue;

		let timer: number;
		const cancel = () => clearTimeout(timer);
		const actions = setup(root, trigger, panel, cancel);
		if (!actions) continue;

		const engaged = () => root.matches(":hover, :has(:focus-visible)");
		const closeIfIdle = () => { if (!engaged()) actions.close() };
		const scheduleClose = onDesktop(() => { timer = schedule(cancel, closeIfIdle, hoverCloseDelay) });

		trigger.onpointerenter = onDesktop(() => { timer = schedule(cancel, actions.open, hoverOpenDelay) });
		trigger.onfocus = onDesktop(actions.open);
		panel.onpointerenter = onDesktop(cancel);
		root.addEventListener("focusout", scheduleClose);
		root.onpointerleave = scheduleClose;
		onPointerModeChange(actions.reset);
		document.addEventListener("keydown", (event) => {
			if (event.key !== "Escape") return;
			if (trigger.ariaExpanded === "true" || panel.dataset.open || engaged()) event.preventDefault();
			actions.reset();
		});
	}
}
