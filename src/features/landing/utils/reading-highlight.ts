import { profile } from "@/src/components/utils/behavior/header-scroll-state";
import { initializeSkillExpansions } from "@/src/features/landing/utils/skill-expansions";

export const initializeReadingHighlight = (): void => {
	if (!profile) return;
	const updateSkillHover = initializeSkillExpansions();

	let block: Element | null = null;
	let timer: number;
	let touch: PointerEvent | undefined;
	let pointer: PointerEvent | undefined;
	let scrollUntil = 0;

	const clear = (): void => {
		updateSkillHover?.();
		clearTimeout(timer);
		block?.classList.remove("reading");
		block = null;
		touch = undefined;
	};

	const activate = (): void => {
		block?.classList.add("reading");
	};

	const moved = (event: PointerEvent) => {
		return touch && Math.hypot(event.x - touch.x, event.y - touch.y) > 10;
	};

	// WEBKIT CAN FIRE POINTERMOVE AFTER SCROLL OR REFLOW WITH A STATIONARY POINTER
	addEventListener("pointermove", (event) => {
		if (moved(event)) clear();
		if (event.pointerType !== "mouse") return;
		if (pointer?.y === event.y && pointer.x === event.x) return;
		pointer = event;
		if (event.timeStamp < scrollUntil) return;
		const next = (event.target as Element).closest(".readable");
		if (block !== next) {
			clear();
			block = next;
			if (block) timer = setTimeout(activate, 100);
		}
		if (!event.buttons && block) updateSkillHover?.(event);
	});
	addEventListener("pointerleave", (event) => {
		if (event.pointerType === "mouse" && event.target === block) clear();
	}, true);
	addEventListener("pointerdown", (event) => {
		if (event.pointerType === "mouse") return;
		clear();
		if (event.pointerType === "touch" && event.isPrimary && !(event.target as Element).closest("a,button")) {
			block = (event.target as Element).closest(".readable");
			if (block) {
				touch = event;
				timer = setTimeout(clear, 351);
			}
		}
	});
	addEventListener("pointerup", (event) => {
		if (touch?.pointerId !== event.pointerId) return;
		if (moved(event) || !getSelection()?.isCollapsed) {
			clear();
			return;
		}
		clearTimeout(timer);
		touch = undefined;
		activate();
		timer = setTimeout(clear, 1300);
	});
	addEventListener("pointercancel", clear);
	addEventListener("blur", clear);
	// SOME WHEEL GESTURES NEVER DISPATCH SCROLLEND
	addEventListener("scroll", (event) => {
		clear();
		scrollUntil = event.timeStamp + 100;
	});
	addEventListener("scrollend", () => { scrollUntil = 0 });
};
