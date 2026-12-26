import { bindOverlayHover, clearOverlayTimer, collectOverlays } from "@/src/components/utils/behavior/overlay";
import { isDesktopPointer, onPointerModeChange } from "@/src/components/utils/behavior/pointer-mode";
import { closeOpenTooltips } from "@/src/components/utils/behavior/tooltip-controller";

export function initializePopoverController(): void {
	for (const popover of collectOverlays("popover")) {
		const { root, panel, trigger } = popover;
		const backdrop = root.querySelector<HTMLElement>("[data-popover-backdrop]");
		const close = root.querySelector<HTMLButtonElement>("[data-popover-close]");
		if (!backdrop || !close) continue;

		let pinned = false;
		const toggle = (open = false): void => {
			clearOverlayTimer(popover);
			if (!open) pinned = false;
			const touch = open && !isDesktopPointer();
			if (!open && panel.contains(document.activeElement)) trigger.focus();
			panel.hidden = backdrop.hidden = !open;
			trigger.ariaExpanded = String(open);
			document.documentElement.toggleAttribute("data-overlay-blur", touch);
			if (touch) {
				closeOpenTooltips();
				close.focus();
			}
		};

		bindOverlayHover(popover, () => toggle(true), () => { if (!pinned) toggle() });
		trigger.onclick = () => {
			pinned = !pinned;
			toggle(pinned);
		};
		close.onclick = () => toggle();
		document.addEventListener("click", (event) => {
			if (!panel.hidden && (event.target === backdrop || !root.contains(event.target as Node))) toggle();
		});
		document.addEventListener("keydown", (event) => {
			if (event.key === "Escape") {
				if (!panel.hidden) event.preventDefault();
				toggle();
			}
		});
		onPointerModeChange(() => toggle());
	}
}
