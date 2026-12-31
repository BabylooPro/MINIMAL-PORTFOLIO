import { clamp, desktop, header as pageTop, profile, reducedMotion } from "@/src/components/utils/behavior/header-scroll-state";
import { initializeMobileRoleRotator } from "@/src/features/landing/utils/mobile-role-rotator";

export const initializeScrollStateController = (): void => {
	const backToTop = document.querySelector<HTMLAnchorElement>("#back");
	const details = document.querySelector<HTMLElement>("#contacts");
	if (!pageTop || !backToTop || !details) return;

	const synchronizeRole = initializeMobileRoleRotator();
	type ContactRow = [element: HTMLElement, links: NodeListOf<HTMLAnchorElement>, height: number];
	const rows = Array.from(details.children as HTMLCollectionOf<HTMLElement>, (row): ContactRow => [
		row,
		row.querySelectorAll<HTMLAnchorElement>("[data-contact]"),
		0,
	]);
	const offsets = [0];
	let distance: number;
	let threshold: number;
	let previous: number;

	const render = (progress: number) => {
		previous = progress;
		pageTop.style.setProperty("--scroll", String(progress));

		rows.forEach(([row, links, height], index) => {
			const step = index === 3 && desktop.matches ? 1 : index;
			const phase = (progress - step * 0.22) * 8;
			const hidden = phase >= 1;
			row.style.translate = `0 ${offsets[step]}px`;
			offsets[index + 1] = (offsets[step] as number) + height * clamp(2 - phase);
			row.style.opacity = String(1 - phase);
			row.hidden = hidden && "until-found";

			links.forEach((link) => {
				const icon = document.querySelector(`#${link.dataset.contact}`) as HTMLAnchorElement;
				icon.inert = !hidden;
				icon.style.opacity = String(phase - 1);
				if (document.activeElement === (hidden ? link : icon)) (hidden ? icon : link).focus({ preventScroll: true });
			});
		});
		details.style.height = `${offsets[desktop.matches ? 3 : 4]}px`;
	};

	const update = () => {
		backToTop.hidden = scrollY <= threshold;
		const progress = clamp(scrollY / distance);
		if (progress === previous) return;
		if (!desktop.matches && (!progress || !previous)) synchronizeRole?.();
		render(progress);
	};

	const measure = () => {
		synchronizeRole?.();
		render(0);
		rows.forEach((row) => { row[2] = row[0].offsetHeight });
		render(0);
		distance = details.offsetHeight + (desktop.matches ? 56 : 0);
		threshold = profile ? distance + profile.offsetHeight + (desktop.matches ? 20 : 24) : 0;
		(pageTop.parentElement as HTMLElement).style.height = `${pageTop.offsetHeight}px`;
		update();
	};

	let timeout: number;
	let dismiss: (() => void) | undefined;
	pageTop.onclick = (event) => {
		const link = event.target as HTMLAnchorElement;
		if (!link.href || event.button) return;
		const feedback = link.querySelector("output");
		if (feedback && getSelection()?.isCollapsed) {
			clearTimeout(timeout);
			dismiss?.();
			const hide = () => { feedback.textContent = "" };
			dismiss = hide;
			void navigator.clipboard?.writeText?.(link.pathname).then(() => {
				if (dismiss !== hide) return;
				feedback.textContent = pageTop.dataset.copied as string;
				timeout = setTimeout(hide, 1500);
			}, () => {});
		}
		if (!link.hreflang) return;
		const anchors = Array.from(document.querySelectorAll<HTMLElement>("main h2,main .readable[id]"));
		const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 1;
		const position = end ? innerHeight : Math.min(innerHeight * 0.3, 161);
		link.hash = scrollY > distance ? anchors.findLast((item) => item.getBoundingClientRect().top <= position)?.id ?? "" : "";
	};

	backToTop.onclick = (event) => {
		if (event.button || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		event.preventDefault();
		pageTop.focus({ preventScroll: true });
		scrollTo({ top: 0, behavior: reducedMotion.matches ? "instant" : "smooth" });
	};

	addEventListener("scroll", update);
	// THE NAME BOX TRACKS TEXT ZOOM AND BREAKPOINTS BUT NOT SCROLL TRANSFORMS
	new ResizeObserver(measure).observe(pageTop.querySelector("[data-header-morph=name]") as HTMLElement);
	addEventListener("beforeprint", () => render(0));
	addEventListener("afterprint", measure);
	details.onbeforematch = () => scrollTo({ top: 0, behavior: "instant" });
	measure();
};
