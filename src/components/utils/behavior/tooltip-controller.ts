import { bindOverlays } from "@/src/components/utils/behavior/overlay";
import { isDesktopGesture, isDesktopPointer } from "@/src/components/utils/behavior/pointer-mode";

let closeActive: (() => void) | undefined;

export function closeOpenTooltips(): void {
	closeActive?.();
}

export function initializeTooltipController(): void {
	bindOverlays("tooltip", (root, trigger, panel, cancel) => {
		const close = () => toggle(false);

		function toggle(open: boolean): void {
			cancel();
			if (open) {
				closeActive = close;
				panel.dataset.open = "true";
			} else {
				if (closeActive === close) closeActive = undefined;
				delete panel.dataset.open;
			}
			panel.ariaHidden = isDesktopPointer() ? null : String(!open);
			trigger.ariaExpanded = isDesktopPointer() ? null : String(open);
		}

		function reset(): void {
			const desktop = isDesktopPointer();
			close();
			panel.role = desktop ? "tooltip" : "status";
			panel.ariaLive = desktop ? "off" : "polite";
			trigger.removeAttribute(desktop ? "aria-controls" : "aria-describedby");
			trigger.setAttribute(desktop ? "aria-describedby" : "aria-controls", panel.id);
		}

		reset();
		trigger.onclick = () => {
			if (!isDesktopGesture()) toggle(!panel.dataset.open);
		};
		for (const type of ["pointerdown", "mousedown"]) {
			document.addEventListener(type, (event) => {
				if (panel.dataset.open && !isDesktopGesture() && !root.contains(event.target as Node)) close();
			});
		}
		return { open: () => toggle(true), close, reset };
	});
}
