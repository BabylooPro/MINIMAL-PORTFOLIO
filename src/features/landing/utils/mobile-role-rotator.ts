import { desktop, reducedMotion } from "@/src/components/utils/behavior/header-scroll-state";

export const initializeMobileRoleRotator = () => {
	const [job, sport, aliases] = document.querySelectorAll<HTMLElement>("[data-role]");
	if (!aliases || !sport || !job) return;
	const element = job.parentElement as HTMLElement;
	const separator = job.nextElementSibling as HTMLElement;

	let timer: number;
	const show = (current: HTMLElement) => {
		delete element.dataset.roleFading;
		clearTimeout(timer);
		const other = current === sport ? job : sport;
		// KEEP THE NEXT FIND TARGET AFTER THE MATCH WITHOUT DETACHING THE SELECTED TEXT
		if (!current.nextElementSibling) {
			if (desktop.matches) element.prepend(job);
			else if (current === sport) element.append(job);
			else element.append(separator, sport);
		}
		job.hidden = false;
		job.style.height = current === sport ? job.offsetHeight + "px" : "";
		current.hidden = false;
		other.hidden = separator.hidden && "until-found";
		if (reducedMotion.matches || scrollY || desktop.matches || document.hidden || !getSelection()?.isCollapsed) return;

		timer = setTimeout(() => {
			if (!document.hasFocus()) return;
			element.dataset.roleFading = "";
			timer = setTimeout(show, 100, other);
		}, current === sport ? 3_000 : 8_000);
	};
	const synchronize = () => {
		separator.hidden = !desktop.matches && (
			getSelection()?.isCollapsed || separator.hidden || !getSelection()?.containsNode(separator.childNodes[0] as Text, true)
		);
		show(!separator.hidden || (
			(!job.hidden || reducedMotion.matches || scrollY) && (sport.hidden || !getSelection()?.containsNode(sport, true))
		) ? job : sport);
	};

	element.addEventListener("beforematch", (event) => show(event.target as HTMLElement));
	document.addEventListener("selectionchange", synchronize);
	reducedMotion.addEventListener("change", synchronize);
	addEventListener("pointerdown", () => {
		aliases.hidden = "until-found";
	});
	document.addEventListener("visibilitychange", synchronize);
	addEventListener("focus", () => {
		clearTimeout(timer);
		timer = setTimeout(synchronize, reducedMotion.matches || scrollY ? 3_000 : 0);
	});
	return synchronize;
};
