import { isDocumentAtBottom, progressBetween, smoothstep } from "@/src/components/utils/behavior/header-scroll-state";

export function initializeScrollStateController(): void {
	const desktop = matchMedia("(min-width: 40rem)");
	const pageTop = document.querySelector<HTMLElement>("[data-page-top]");
	const header = document.querySelector<HTMLElement>("[data-page-header]");
	const footer = document.querySelector<HTMLElement>("[data-page-footer]");
	const backToTop = document.querySelector<HTMLAnchorElement>("[data-back-to-top]");
	const identity = document.querySelector<HTMLElement>("[data-header-identity]");
	const details = document.querySelector<HTMLElement>("[data-header-scroll-hidden]");
	const content = document.querySelector<HTMLElement>("[data-header-scroll-content]");
	const space = pageTop?.parentElement;
	if (!space || !pageTop || !header || !footer || !backToTop || !identity || !details || !content) return;

	let scheduled = false;
	let previousProgress = 0;
	const update = () => {
		scheduled = false;
		const y = scrollY;
		const progress = desktop.matches ? Math.min(y / 180, 1) : 0;
		const collapsed = !desktop.matches && y > 24;

		footer.toggleAttribute("data-expanded", desktop.matches && isDocumentAtBottom());
		backToTop.toggleAttribute("hidden", y === 0);
		header.toggleAttribute("data-scrolled", y > 0);
		header.toggleAttribute("data-fully-compact", progress === 1);
		details.toggleAttribute("data-collapsed", collapsed);
		details.toggleAttribute("inert", collapsed || progress === 1);

		if (progress === previousProgress) return;
		previousProgress = progress;
		header.style.setProperty("--header-progress", String(progress));
		header.style.setProperty("--header-morph", String(smoothstep(progressBetween(progress, 0.65, 0.9))));
	};

	// Only the intrinsic heights change on resize. Keep them independent of scroll progress.
	const measure = () => {
		const identityHeight = identity.getBoundingClientRect().height;
		const detailsHeight = content.getBoundingClientRect().height;
		space.style.setProperty("--identity-height", `${identityHeight}px`);
		space.style.setProperty("--header-details-height", `${detailsHeight}px`);
		update();
	};

	backToTop.onclick = (event) => {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		scrollTo(0, 0);
		requestAnimationFrame(() => {
			pageTop.focus({ preventScroll: true });
			scrollTo(0, 0);
		});
	};

	const schedule = () => {
		if (scheduled) return;
		scheduled = true;
		requestAnimationFrame(update);
	};

	addEventListener("scroll", () => desktop.matches ? schedule() : update(), { passive: true });
	addEventListener("resize", schedule);
	addEventListener("pageshow", update);
	addEventListener("beforeprint", () => {
		details.removeAttribute("data-collapsed");
		details.inert = false;
	});
	addEventListener("afterprint", measure);
	desktop.addEventListener("change", measure);

	const observer = new ResizeObserver(measure);
	observer.observe(identity);
	observer.observe(content);
	measure();
	details.dataset.ready = "";
}
