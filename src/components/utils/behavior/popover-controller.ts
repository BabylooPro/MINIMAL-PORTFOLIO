import { bindOverlays } from "@/src/components/utils/behavior/overlay";
import { isDesktopPointer } from "@/src/components/utils/behavior/pointer-mode";
import { closeOpenTooltips } from "@/src/components/utils/behavior/tooltip-controller";

export function initializePopoverController(): void {
	bindOverlays("popover", (root, trigger, panel, cancel) => {
		const backdrop = root.querySelector<HTMLElement>("[data-popover-backdrop]");
		const close = root.querySelector<HTMLButtonElement>("[data-popover-close]");
		if (!backdrop || !close) return;

		let pinned = false;
		const toggle = (open = false): void => {
			cancel();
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

		trigger.onclick = () => {
			pinned = !pinned;
			toggle(pinned);
		};
		close.onclick = () => toggle();
		document.addEventListener("click", (event) => {
			if (!panel.hidden && (event.target === backdrop || !root.contains(event.target as Node))) toggle();
		});
		return { open: () => toggle(true), close: () => { if (!pinned) toggle() }, reset: () => toggle() };
	});
}
