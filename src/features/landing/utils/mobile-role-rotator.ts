import { desktop, reducedMotion } from "@/src/components/utils/behavior/header-scroll-state";

export const initializeMobileRoleRotator = () => {
	const [job, sport, aliases] = document.querySelectorAll<HTMLElement>("[data-role]");
	if (!aliases || !sport || !job) return;
	const element = job.parentElement as HTMLElement;
	const separator = job.nextElementSibling as HTMLElement;

	let timer: number;
	const show = (current: HTMLElement) => {
		clearTimeout(timer);
		delete element.dataset.roleFading;
		const other = current === job ? sport : job;
		// KEEP THE NEXT FIND TARGET AFTER THE MATCH WITHOUT DETACHING THE SELECTED TEXT
		if (!current.nextElementSibling) {
			if (desktop.matches) element.prepend(job, separator);
			else element.append(separator, other);
		}
		other.hidden = !desktop.matches && "until-found";
		current.hidden = false;
		if (scrollY || document.hidden || desktop.matches || reducedMotion.matches || !getSelection()?.isCollapsed) return;

		timer = setTimeout(() => {
			if (!document.hasFocus()) return;
			element.dataset.roleFading = "";
			timer = setTimeout(show, 100, other);
		}, current === job ? 8_000 : 3_000);
	};
	const synchronize = () => {
		const selected = !desktop.matches && sport.contains(getSelection()?.anchorNode as Node | null);
		job.hidden = false;
		job.style.height = selected ? `${job.offsetHeight}px` : "";
		show(selected ? sport : job);
	};
	const resume = () => show(element.firstElementChild as HTMLElement);

	element.addEventListener("beforematch", (event) => show(event.target as HTMLElement));
	document.addEventListener("selectionchange", resume);
	reducedMotion.onchange = synchronize;
	addEventListener("pointerdown", () => {
		aliases.hidden = "until-found";
	});
	document.addEventListener("visibilitychange", resume);
	addEventListener("focus", resume);
	return synchronize;
};
