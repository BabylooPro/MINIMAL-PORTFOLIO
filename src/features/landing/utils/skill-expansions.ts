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

	function swap(term: HTMLElement, expand: boolean, animate: boolean): void {
		const list = term.closest("ul");
		if (!list) return;
		const width = term.offsetWidth;
		const [short, full] = term.children;
		(expand ? short : full)?.setAttribute("hidden", "until-found");
		(expand ? full : short)?.removeAttribute("hidden");

		// Keep the row on one line when a long definition exhausts the available space.
		const scale = list.style.scale || "1";
		list.style.scale = expand ? `${list.clientWidth / list.scrollWidth} 1` : "";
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
		if (active) swap(active, false, !next);
		if (next) swap(next, true, true);
		active = next;
	}

	function termAt(event: Event) {
		return (event.target as Element).closest<HTMLElement>("abbr");
	}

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
	skills.addEventListener("pointerout", (event) => {
		const term = termAt(event);
		if (!term || term.contains(event.relatedTarget as Node | null)) return;
		pointer = undefined;
		cancel();
		if (active === term && !event.buttons && getSelection()?.isCollapsed) show();
	});
	skills.addEventListener("focusin", (event) => {
		const term = termAt(event);
		if (term?.matches(":focus-visible") && desktop.matches) show(term);
	});
	skills.addEventListener("focusout", (event) => { if (active === event.target) show() });
	skills.addEventListener("beforematch", (event) => {
		const term = termAt(event);
		if (!term) return;
		show(event.target === term.lastElementChild ? term : undefined);
		// Wait for the sticky header to collapse after the browser's search jump.
		setTimeout(() => term.scrollIntoView({ block: "center", behavior: "instant" }), 100);
	});

	addEventListener("pointerdown", cancel);
	addEventListener("scroll", cancel);
	addEventListener("resize", () => show());
	addEventListener("keydown", (event) => { if (event.key === "Escape") show() });
}
