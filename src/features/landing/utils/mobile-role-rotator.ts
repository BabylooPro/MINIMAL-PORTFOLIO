import { desktop } from "@/src/components/utils/behavior/header-scroll-state";

export function initializeMobileRoleRotator() {
	const reduced = matchMedia("(prefers-reduced-motion: reduce)");
	const [job, sport, aliases] = document.querySelectorAll<HTMLElement>("[data-role]");
	if (!job || !sport || !aliases) return;
	const element = job.parentElement as HTMLElement;

	let timer: number;
	const show = (current: HTMLElement) => {
		clearTimeout(timer);
		delete element.dataset.roleFading;
		const other = current === job ? sport : job;
		current.hidden = false;
		other.hidden = !desktop.matches && "until-found";
		if (desktop.matches || reduced.matches || document.hidden || scrollY) return;

		timer = setTimeout(() => {
			element.dataset.roleFading = "";
			timer = setTimeout(show, 100, other);
		}, current === job ? 8_000 : 3_000);
	};
	const synchronize = () => {
		show(job);
		element.style.height = desktop.matches ? "" : `${job.offsetHeight}px`;
	};

	element.addEventListener("beforematch", (event) => show(event.target as HTMLElement));
	reduced.addEventListener("change", synchronize);
	document.addEventListener("visibilitychange", synchronize);
	addEventListener("pointerdown", () => {
		aliases.hidden = "until-found";
	});
	return synchronize;
}
