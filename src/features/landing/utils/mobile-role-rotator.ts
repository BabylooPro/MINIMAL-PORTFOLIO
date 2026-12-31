import { desktop, reducedMotion } from "@/src/components/utils/behavior/header-scroll-state";

export const initializeMobileRoleRotator = () => {
	const [job, sport, aliases] = document.querySelectorAll<HTMLElement>("[data-role]");
	if (!job || !sport || !aliases) return;
	const element = job.parentElement as HTMLElement;

	let timer: number;
	const show = (current: HTMLElement) => {
		delete element.dataset.roleFading;
		clearTimeout(timer);
		const other = current === job ? sport : job;
		// KEEP THE NEXT FIND TARGET AFTER THE MATCH WITHOUT DETACHING THE SELECTED TEXT
		if (current.hidden) element.append(other.nextElementSibling as HTMLElement, other);
		other.hidden = !desktop.matches && "until-found";
		current.hidden = false;
		if (scrollY || document.hidden || desktop.matches || reducedMotion.matches || !getSelection()?.isCollapsed) return;

		timer = setTimeout(() => {
			if (!document.hasFocus()) return;
			element.dataset.roleFading = "";
			timer = setTimeout(show, 100, other);
		}, current === job ? 8_000 : 3_000);
	};
	const synchronize = () => show(job);
	const resume = () => show(element.firstElementChild as HTMLElement);

	addEventListener("focus", resume);
	document.addEventListener("selectionchange", resume);
	element.addEventListener("beforematch", (event) => show(event.target as HTMLElement));
	reducedMotion.onchange = synchronize;
	document.addEventListener("visibilitychange", resume);
	addEventListener("pointerdown", () => {
		aliases.hidden = "until-found";
	});
	return synchronize;
};
