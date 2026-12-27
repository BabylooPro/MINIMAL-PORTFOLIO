import { initializeSkillExpansions } from "@/src/features/landing/utils/skill-expansions";

export function initializeReadingHighlight(): void {
	if (!document.querySelector(".readable")) return;
	const updateSkillHover = initializeSkillExpansions();

	let block: Element | null = null;
	let timer: number;
	let touch: PointerEvent | undefined;
	let touchStart = 0;
	let pointer: PointerEvent | undefined;
	let scrollUntil = 0;

	function clear(): void {
		updateSkillHover?.();
		clearTimeout(timer);
		block?.classList.remove("reading");
		block = null;
		touch = undefined;
	}

	function activate(): void {
		if (getSelection()?.isCollapsed) block?.classList.add("reading");
	}

	function moved(start: PointerEvent, end: PointerEvent): boolean {
		return Math.hypot(end.clientX - start.clientX, end.clientY - start.clientY) > 10;
	}

	// WEBKIT CAN FIRE POINTERMOVE AFTER SCROLL OR REFLOW WITH A STATIONARY POINTER
	addEventListener("pointermove", (event) => {
		if (touch && moved(touch, event)) clear();
		if (event.pointerType !== "mouse" || event.buttons) return;
		if (pointer?.clientX === event.clientX && pointer.clientY === event.clientY) return;
		pointer = event;
		if (event.timeStamp < scrollUntil) return;
		const next = (event.target as Element).closest(".readable");
		if (next !== block) {
			clear();
			block = next;
			if (block) timer = setTimeout(activate, 100);
		}
		if (block) updateSkillHover?.(event);
	});
	addEventListener("pointerleave", (event) => {
		if (event.pointerType === "mouse" && event.target === block) clear();
	}, true);
	addEventListener("pointerdown", (event) => {
		clear();
		const target = event.target as Element;
		if (event.pointerType === "touch" && event.isPrimary && !target.closest("a,button")) {
			block = target.closest(".readable");
			if (block) {
				touch = event;
				touchStart = event.timeStamp;
			}
		}
	});
	addEventListener("pointerup", (event) => {
		if (!touch || touch.pointerId !== event.pointerId) return;
		if (moved(touch, event) || event.timeStamp - touchStart > 350) return clear();
		touch = undefined;
		activate();
		timer = setTimeout(clear, 1300);
	});
	addEventListener("pointercancel", clear);
	addEventListener("blur", clear);
	document.addEventListener("selectionchange", () => { if (!getSelection()?.isCollapsed) clear() });
	// SOME WHEEL GESTURES NEVER DISPATCH SCROLLEND
	addEventListener("scroll", (event) => {
		clear();
		scrollUntil = event.timeStamp + 100;
	});
	addEventListener("scrollend", () => { scrollUntil = 0 });
}
