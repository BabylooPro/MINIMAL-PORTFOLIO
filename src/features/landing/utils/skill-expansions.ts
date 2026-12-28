import { desktop, header, reducedMotion } from "@/src/components/utils/behavior/header-scroll-state";

export function initializeSkillExpansions() {
	const skills = document.querySelector("#skills-title + dl") as HTMLElement;
	if (!skills) return;
	const title = skills.previousElementSibling as HTMLElement;

	let active: HTMLElement | undefined;
	let timer: number | undefined;
	let animation: Animation | undefined;
	let searchMatch: HTMLElement | undefined;

	function cancel(): void {
		clearTimeout(timer);
		timer = undefined;
	}

	// KEEP THE HIDDEN FORM LAST WITHOUT DETACHING THE NODE SELECTED BY NATIVE FIND
	function swap(term: HTMLElement, animate: boolean): void {
		const current = term.firstElementChild as HTMLElement;
		const next = term.lastElementChild as HTMLElement;
		const width = term.offsetWidth;
		const lineHeight = term.offsetHeight;

		current.hidden = "until-found";
		next.hidden = false;
		term.append(current);
		const sibling = next.previousElementSibling;
		if (sibling === searchMatch) term.prepend(next);
		else if (sibling) current.before(sibling);
		if (current.id.endsWith("-alias")) next.after(current);
		current.removeAttribute("style");

		if (current.id || (term.matches("abbr") && (term.closest("ul") as HTMLElement).offsetHeight <= lineHeight)) {
			const nextWidth = term.offsetWidth;
			if (animate && !reducedMotion.matches && width !== nextWidth) {
				const timing = { duration: 150, easing: "ease-out" };
				animation = term.animate({ width: [`${width}px`, `${nextWidth}px`] }, timing);
			}
			return;
		}

		current.hidden = false;
		if (!searchMatch && desktop.matches && title.getBoundingClientRect().top < header.offsetHeight) {
			const above = term.getBoundingClientRect().top >= header.offsetHeight + lineHeight;
			next.style.top = `${term.offsetTop - (above ? lineHeight : 0)}px`;
		}
	}

	function show(next?: HTMLElement, match?: HTMLElement): void {
		cancel();
		if (next === active) return;
		searchMatch = match;
		animation?.finish();
		if (active) swap(active, !next);
		if (next) swap(next, true);
		active = next;
	}

	function termAt(event: Event) {
		return (event.target as Element).closest<HTMLElement>("abbr");
	}

	const syncKeyboardAccess = () => {
		show();
		for (const term of skills.querySelectorAll("abbr")) term.tabIndex = desktop.matches ? 0 : -1;
	};

	function hover(event?: PointerEvent): void {
		if (!event) {
			cancel();
			return;
		}
		if (timer || !desktop.matches) return;
		const term = termAt(event);
		if (!term || active === term) return;
		timer = setTimeout(() => {
			timer = undefined;
			if (term.matches(":hover") && getSelection()?.isCollapsed) show(term);
		}, 350);
	}

	skills.addEventListener("pointerleave", (event) => {
		const term = event.target as HTMLElement;
		if (!term.matches("abbr")) return;
		cancel();
		if (active === term && !searchMatch && !event.buttons && getSelection()?.isCollapsed) show();
	}, true);
	// CLOSING FIND CAN FOCUS THE SELECTED ACRONYM AND REOPEN ITS DEFINITION
	skills.addEventListener("focusin", (event) => {
		const term = termAt(event);
		if (term?.matches(":focus-visible") && desktop.matches && getSelection()?.isCollapsed) show(term);
	});
	skills.addEventListener("focusout", (event) => { if (active === event.target) show() });
	skills.addEventListener("beforematch", (event) => {
		const match = event.target as HTMLElement;
		if (desktop.matches) title.scrollIntoView({ behavior: "instant" });
		const term = match.parentElement;
		if (!term) return;
		if (term === active) show(undefined, match);
		if (match.nextElementSibling && match.id) match.before(match.nextElementSibling);
		if (match.id) show(term, match);
	});

	desktop.addEventListener("change", syncKeyboardAccess);
	syncKeyboardAccess();
	addEventListener("keydown", (event) => { if (event.key === "Escape") show() });
	return hover;
}
