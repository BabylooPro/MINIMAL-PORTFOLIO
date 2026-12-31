import { desktop, footer, header, reducedMotion } from "@/src/components/utils/behavior/header-scroll-state";

export const initializeSkillExpansions = () => {
	const title = document.querySelector("#skills-title") as HTMLElement;
	if (!title) return;
	const skills = title.nextElementSibling as HTMLElement;

	let active: HTMLElement | undefined;
	// ESCAPE DISMISSES THE KEYBOARD EXPANSION WITHOUT MOVING FOCUS
	let keyboardTerm: HTMLElement | undefined;
	let timer: number | undefined;
	let animation: Animation | undefined;
	let searchMatch: HTMLElement | undefined;
	let position: (() => void) | undefined;

	const cancel = (): void => {
		clearTimeout(timer);
		timer = undefined;
	};

	// KEEP THE HIDDEN FORM LAST WITHOUT DETACHING THE NODE SELECTED BY NATIVE FIND
	const swap = (term: HTMLElement, animate: boolean) => {
		const next = term.lastElementChild as HTMLElement;
		const current = term.firstElementChild as HTMLElement;
		const width = term.offsetWidth;
		const lineHeight = term.offsetHeight;

		current.hidden = "until-found";
		next.hidden = false;
		term.append(current);
		const sibling = next.previousElementSibling;
		if (sibling === searchMatch) term.prepend(next);
		else if (sibling) current.before(sibling);
		if (current.dataset.alias) next.after(current);
		current.removeAttribute("style");

		if (current.id || (term.matches("abbr") && (term.closest("ul") as HTMLElement).offsetHeight <= lineHeight)) {
			if (!animate || reducedMotion.matches) return;
			const nextWidth = term.offsetWidth;
			if (width !== nextWidth) {
				const timing = { duration: 150, easing: "ease-out" };
				animation = term.animate({ width: [width + "px", nextWidth + "px"] }, timing);
			}
			return;
		}

		current.hidden = false;
		if (!desktop.matches) return;

		// KEEP THE SEARCHABLE TEXT ATTACHED WHILE THE TERM MOVES BEHIND EITHER STICKY BAR
		return () => {
			const { top, bottom } = term.getBoundingClientRect();
			const edge = header.getBoundingClientRect().bottom;
			const outside = bottom <= edge || top >= footer.getBoundingClientRect().top;

			next.style.top = !outside && title.getBoundingClientRect().top < edge ? `${term.offsetTop - Math.min(lineHeight, top - edge)}px` : "";
			next.style.opacity = outside ? "0" : "";
		};
	};

	const show = (next?: HTMLElement, match?: HTMLElement): void => {
		cancel();
		if (active === next) return;
		if (!next) keyboardTerm = undefined;
		searchMatch = match;
		animation?.finish();
		if (active) swap(active, !next);
		position = next && swap(next, true);
		active = next;
		position?.();
	};

	const syncKeyboardAccess = () => {
		show();
		const enabled = desktop.matches;
		for (const term of skills.querySelectorAll("abbr")) {
			term.tabIndex = enabled ? 0 : -1;
			term.onpointerleave = term.onpointerdown = cancel;
			// CLOSING FIND CAN FOCUS THE SELECTED ACRONYM AND REOPEN ITS DEFINITION
			term.onfocus = () => {
				if (term.matches(":focus-visible") && enabled && getSelection()?.isCollapsed) {
					keyboardTerm = term;
					show(term);
				}
			};
			term.onblur = () => {
				keyboardTerm = undefined;
				if (active === term) show();
			};
		}
	};

	const hover = (event?: PointerEvent) => {
		if (!event) {
			cancel();
			position?.();
		}
		if (!desktop.matches || timer || searchMatch || !getSelection()?.isCollapsed) return;
		// INLINE EXPANSIONS CAN TRIGGER POINTERLEAVE WITHOUT A MOUSE MOVEMENT
		const term = (event as (PointerEvent & { target: Element }) | undefined)?.target.closest<HTMLElement>("abbr");
		if (term === active) return;
		if (!active?.matches(":active")) show(keyboardTerm);
		if (term && term !== active) timer = setTimeout(show, 350, term);
	};

	skills.addEventListener("beforematch", (event) => {
		const match = event.target as HTMLElement;
		if (desktop.matches) title.scrollIntoView();
		const term = match.parentElement as HTMLElement;
		if (term === active) show(undefined, match);
		if (!match.id) return;
		if (match.nextElementSibling) match.before(match.nextElementSibling);
		show(term, match);
	});

	addEventListener("resize", () => position?.());
	desktop.addEventListener("change", syncKeyboardAccess);
	syncKeyboardAccess();
	addEventListener("keydown", (event) => { if (event.key === "Escape") show() });
	return hover;
};
