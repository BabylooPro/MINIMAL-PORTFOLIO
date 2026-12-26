export function initializeSkillExpansions(): void {
	const skills = document.querySelector<HTMLElement>("#skills-title + dl");
	if (!skills) return;

	let active: HTMLElement | undefined;
	let timer: number | undefined;
	let animation: Animation | undefined;
	let pointer: PointerEvent | undefined;
	const desktop = matchMedia("(min-width: 40rem)");
	const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

	function cancel(): void {
		clearTimeout(timer);
		timer = undefined;
	}

	// Keep long rows visible even with wider system fonts.
	function fit(list: HTMLElement): void {
		const ratio = list.clientWidth / list.scrollWidth;
		list.style.scale = ratio < 1 ? `${ratio} 1` : "";
	}

	function swap(term: HTMLElement, animate: boolean): void {
		const list = term.closest("ul");
		const current = term.firstElementChild;
		if (!list || !current) return;
		const width = term.offsetWidth;

		// Chrome can skip a hidden match preceding the current result in the same term.
		current.setAttribute("hidden", "until-found");
		term.lastElementChild?.removeAttribute("hidden");
		term.append(current);

		const scale = list.style.scale || "1";
		fit(list);
		if (animate && !reducedMotion.matches) {
			const timing = { duration: 150, easing: "ease-out" };
			list.animate({ scale: [scale, list.style.scale || "1"] }, timing);
			animation = term.animate({ width: [`${width}px`, `${term.offsetWidth}px`] }, timing);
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

	skills.addEventListener("pointermove", (event) => {
		// WebKit can emit pointer moves at unchanged coordinates after a scroll or reflow.
		if (pointer?.clientX === event.clientX && pointer.clientY === event.clientY) return;
		pointer = event;
		if (timer || event.buttons || event.pointerType !== "mouse" || !desktop.matches) return;
		const term = termAt(event);
		if (!term || active === term) return;
		timer = setTimeout(() => {
			timer = undefined;
			if (term.matches(":hover") && getSelection()?.isCollapsed) show(term);
		}, 350);
	});
	skills.addEventListener("pointerleave", (event) => {
		const term = event.target as HTMLElement;
		if (!term.matches("abbr")) return;
		pointer = undefined;
		cancel();
		if (active === term && !event.buttons && getSelection()?.isCollapsed) show();
	}, true);
	skills.addEventListener("focusin", (event) => {
		const term = termAt(event);
		// Closing the browser's Find bar can focus the selected acronym.
		if (term?.matches(":focus-visible") && desktop.matches && getSelection()?.isCollapsed) show(term);
	});
	skills.addEventListener("focusout", (event) => { if (active === event.target) show() });
	skills.addEventListener("beforematch", (event) => {
		const term = termAt(event);
		if (!term) return;
		const definition = (event.target as HTMLElement).id === term.getAttribute("aria-describedby");
		show(definition ? term : undefined);
	});

	addEventListener("pointerdown", cancel);
	addEventListener("scroll", cancel);
	desktop.addEventListener("change", syncKeyboardAccess);
	syncKeyboardAccess();
	new ResizeObserver(() => skills.querySelectorAll("ul").forEach(fit)).observe(skills);
	addEventListener("keydown", (event) => { if (event.key === "Escape") show() });
}
