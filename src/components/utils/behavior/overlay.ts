import { isDesktopGesture, isDesktopPointer, onPointerModeChange } from "@/src/components/utils/behavior/pointer-mode";

export function initializeOverlays(): void {
	for (const root of document.querySelectorAll<HTMLElement>("[data-tooltip],[data-popover]")) {
		const trigger = root.querySelector("button") as HTMLButtonElement;
		const panel = root.lastElementChild as HTMLElement;
		const dialog = panel instanceof HTMLDialogElement ? panel : null;
		const backdrop = panel.previousElementSibling as HTMLElement;
		let timer: number;
		let pinned = false;
		let open = false;

		const cancel = () => clearTimeout(timer);
		const toggle = (visible = false) => {
			cancel();
			const desktop = isDesktopPointer();
			if (!visible) pinned = false;
			if (dialog) {
				if (visible === open) return;
				backdrop.hidden = !visible;
				document.documentElement.toggleAttribute("data-overlay-blur", visible && !desktop);
				if (!visible) {
					const restore = !desktop || panel.contains(document.activeElement);
					dialog.close();
					if (restore) trigger.focus({ preventScroll: true });
				} else if (desktop) dialog.open = true;
				else dialog.showModal();
			} else {
				if (visible) panel.dataset.open = "true";
				else delete panel.dataset.open;
				panel.ariaHidden = desktop ? null : String(!visible);
			}
			open = visible;
			trigger.ariaExpanded = dialog || !desktop ? String(open) : null;
		};
		const reset = () => {
			toggle();
			if (dialog) return;
			const desktop = isDesktopPointer();
			panel.role = desktop ? "tooltip" : "status";
			panel.ariaLive = desktop ? "off" : "polite";
			trigger.removeAttribute(desktop ? "aria-controls" : "aria-describedby");
			trigger.setAttribute(desktop ? "aria-describedby" : "aria-controls", panel.id);
		};
		const show = () => toggle(true);
		const leave = () => {
			if (!isDesktopGesture()) return;
			cancel();
			timer = setTimeout(() => {
				if (!pinned && !root.matches(":hover,:has(:focus-visible)")) toggle();
			}, 150);
		};
		reset();
		onPointerModeChange(reset);
		trigger.onpointerenter = () => {
			if (!isDesktopGesture()) return;
			cancel();
			if (dialog) show();
			else timer = setTimeout(show, 300);
		};
		trigger.onfocus = () => { if (isDesktopGesture()) show() };
		panel.onpointerenter = cancel;
		root.onpointerleave = leave;
		root.addEventListener("focusout", leave);
		trigger.onclick = () => {
			if (dialog) {
				pinned = !pinned;
				toggle(pinned);
			} else if (!isDesktopGesture()) toggle(!open);
		};
		if (dialog) {
			const close = dialog.querySelector("button") as HTMLButtonElement;
			const link = dialog.querySelector("a") as HTMLAnchorElement;
			close.onclick = () => toggle();
			dialog.onclick = (event) => {
				if (event.target === dialog && dialog.matches(":modal")) toggle();
			};
			dialog.onkeydown = (event) => {
				if (event.key === "Tab" && dialog.matches(":modal")) {
					event.preventDefault();
					(event.target === close ? link : close).focus();
				}
			};
		}
		document.addEventListener("pointerdown", (event) => {
			if (open && !root.contains(event.target as Node)) toggle();
		});
		document.addEventListener("keydown", (event) => {
			if (event.key !== "Escape") return;
			if (open) event.preventDefault();
			toggle();
		});
	}
}
