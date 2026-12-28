import { desktop, reducedMotion } from "@/src/components/utils/behavior/header-scroll-state";

export function initializeSkillExpansions() {
	const skills = document.querySelector("#skills-title + dl") as HTMLElement;
	if (!skills) return;
	const title = skills.previousElementSibling as HTMLElement;

	let active: HTMLElement | undefined;
	let timer: number | undefined;
	let animation: Animation | undefined;

	function cancel(): void {
		clearTimeout(timer);
		timer = undefined;
	}

	// KEEP THE HIDDEN FORM LAST SO CHROME CAN FIND IT AFTER THE CURRENT MATCH
	function swap(term: HTMLElement, animate: boolean): void {
		const list = term.closest("ul");
		const current = term.firstElementChild as HTMLElement;
		const next = term.lastElementChild as HTMLElement;
		if (!list || !current) return;
		const width = term.offsetWidth;
		const lineHeight = term.offsetHeight;

		current.hidden = "until-found";
		next.hidden = false;
		term.append(current);
		if (next.previousElementSibling) current.before(next.previousElementSibling);
		if (current.id.endsWith("-alias")) next.after(current);
		if (current.id) current.removeAttribute("style");

		if (!current.id && (!term.matches("abbr") || list.offsetHeight > lineHeight)) {
			current.hidden = false;
			if (desktop.matches) {
				const header = document.querySelector("header")?.offsetHeight ?? 0;
				const near = title.getBoundingClientRect().top < header;
				const above = term.getBoundingClientRect().top >= header + next.offsetHeight + 8;
				next.style.inset = near ? `${term.offsetTop + (above ? -8 : lineHeight + 8)}px 0 auto` : "";
				next.style.translate = near && above ? "0 -100%" : "";
				next.style.maxWidth = near ? "none" : "";
			}
			return;
		}
		const nextWidth = term.offsetWidth;
		if (animate && !reducedMotion.matches && width !== nextWidth) {
			const timing = { duration: 150, easing: "ease-out" };
			animation = term.animate({ width: [`${width}px`, `${nextWidth}px`] }, timing);
		}
	}

	function show(next?: HTMLElement): void {
		cancel();
		if (next === active) return;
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
		if (active === term && !event.buttons && getSelection()?.isCollapsed) show();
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
		if (term === active) show();
		if (match.nextElementSibling && match.id) match.before(match.nextElementSibling);
		if (match.id) show(term);
	});

	desktop.addEventListener("change", syncKeyboardAccess);
	syncKeyboardAccess();
	addEventListener("keydown", (event) => { if (event.key === "Escape") show() });
	return hover;
}
