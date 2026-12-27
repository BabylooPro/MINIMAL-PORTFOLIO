import { clamp, desktop } from "@/src/components/utils/behavior/header-scroll-state";
import { initializeMobileRoleRotator } from "@/src/features/landing/utils/mobile-role-rotator";

export function initializeScrollStateController(): void {
	const pageTop = document.querySelector("header");
	const profile = document.querySelector<HTMLElement>("#profile");
	const backToTop = document.querySelector<HTMLAnchorElement>("#back");
	const details = document.querySelector<HTMLElement>("#contacts");
	if (!pageTop || !backToTop || !details) return;

	const synchronizeRole = initializeMobileRoleRotator();
	const rows = Array.from(details.children) as HTMLElement[];
	const contacts = rows.map((row) => row.querySelectorAll<HTMLAnchorElement>("[data-contact]"));
	const offsets = [0];
	let heights: number[] = [];
	let distance: number;
	let threshold: number;
	let previous: number;

	const render = (progress: number) => {
		previous = progress;
		pageTop.style.setProperty("--scroll", String(progress));

		rows.forEach((row, index) => {
			const step = index === 3 && desktop.matches ? 1 : index;
			const phase = (progress - step * 0.22) * 8;
			const hidden = phase >= 1;
			row.style.translate = `0 ${offsets[step]}px`;
			offsets[index + 1] = (offsets[step] as number) + (heights[index] ?? 0) * clamp(2 - phase);
			row.style.opacity = String(1 - phase);
			row.hidden = hidden && "until-found";

			contacts[index]?.forEach((link) => {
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
		if (progress !== previous) render(progress);
	};

	const measure = () => {
		synchronizeRole?.();
		render(0);
		heights = rows.map((row) => row.offsetHeight);
		render(0);
		distance = details.offsetHeight + (desktop.matches ? 56 : 0);
		threshold = profile ? distance + (desktop.matches ? 20 : 24) + profile.offsetHeight : 0;
		(pageTop.parentElement as HTMLElement).style.height = `${pageTop.offsetHeight}px`;
		update();
	};

	new IntersectionObserver(([entry]) => {
		document.documentElement.toggleAttribute("data-end", entry?.isIntersecting);
	}).observe(document.querySelector("#end") as HTMLElement);

	backToTop.onclick = (event) => {
		if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		pageTop.focus({ preventScroll: true });
		scrollTo(0, 0);
	};

	addEventListener("scroll", update);
	addEventListener("resize", measure);
	addEventListener("beforeprint", () => render(0));
	addEventListener("afterprint", measure);
	details.onbeforematch = () => scrollTo({ top: 0, behavior: "instant" });
	measure();
}
