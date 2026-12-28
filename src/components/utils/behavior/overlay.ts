import { desktopPointer, isDesktopGesture } from "@/src/components/utils/behavior/pointer-mode";

export function initializeOverlays(): void {
	for (const root of document.querySelectorAll<HTMLElement>("[data-tooltip],[data-popover]")) {
		const trigger = root.firstElementChild as HTMLButtonElement;
		const dialog = root.querySelector("dialog");
		const panel = root.lastElementChild as HTMLElement;
		let timer: number;
		let pinned = false;
		let open = false;

		const cancel = () => clearTimeout(timer);
		const toggle = (visible = false) => {
			cancel();
			pinned = visible && pinned;
			if (dialog) {
				if (visible === open && !pinned) return;
				if (!visible) {
					const restore = dialog.matches(":modal,:focus-within");
					document.body.style.width = "";
					dialog.close();
					if (restore) trigger.focus({ preventScroll: true });
				} else {
					const width = document.body.getBoundingClientRect().width;
					if (isDesktopGesture()) {
						dialog.open = true;
						const rect = trigger.getBoundingClientRect();
						const space = dialog.offsetHeight + 12;
						const above = rect.bottom + space > (document.querySelector("footer") as HTMLElement).getBoundingClientRect().top;
						const fallback = rect.top >= space ? "up" : "";
						if (pinned && above && rect.top - space < (document.querySelector("header") as HTMLElement).getBoundingClientRect().bottom) dialog.open = false;
						else dialog.dataset.side = above ? fallback : "down";
					}
					if (!dialog.open) {
						document.body.style.width = `${width}px`;
						dialog.showModal();
					}
				}
			} else {
				panel.dataset.open = String(visible);
				panel.ariaHidden = desktopPointer.matches ? null : String(!visible);
			}
			open = visible;
			trigger.ariaExpanded = !dialog && desktopPointer.matches ? null : String(visible);
		};
		const reset = () => {
			toggle();
			if (dialog) return;
			const desktop = desktopPointer.matches;
			panel.role = desktop ? "tooltip" : "status";
			panel.ariaLive = desktop ? "off" : "polite";
			trigger.setAttribute(desktop ? "aria-describedby" : "aria-controls", panel.id);
			trigger.removeAttribute(desktop ? "aria-controls" : "aria-describedby");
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
		desktopPointer.addEventListener("change", reset);
		trigger.onpointerenter = (event) => {
			if (!isDesktopGesture() || panel.contains(event.relatedTarget as Node)) return;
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
			addEventListener("resize", reset);
			addEventListener("scroll", () => { if (open && !dialog.matches(":modal")) toggle() });
			const close = dialog.firstElementChild as HTMLButtonElement;
			close.onclick = reset;
			dialog.onclick = (event) => {
				if (event.target === dialog) toggle();
			};
			dialog.onkeydown = (event) => {
				if (event.key === "Tab" && dialog.matches(":modal")) {
					event.preventDefault();
					(event.target === close ? dialog.querySelector("a") : close)?.focus();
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
