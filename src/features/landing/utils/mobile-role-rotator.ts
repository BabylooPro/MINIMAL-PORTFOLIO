export function initializeMobileRoleRotator(): void {
	const enabled = matchMedia("(width < 40rem) and (prefers-reduced-motion: no-preference)");

	for (const element of document.querySelectorAll<HTMLElement>("[data-mobile-role-rotator]")) {
		const roles = element.querySelectorAll<HTMLElement>("[data-mobile-role]");
		if (roles.length < 2) continue;

		let index = 0;
		let timer: number;
		const synchronize = () => {
			clearTimeout(timer);
			delete element.dataset.roleFading;
			if (!enabled.matches || document.hidden) return;

			timer = setTimeout(() => {
				element.dataset.roleFading = "";
				timer = setTimeout(() => {
					roles[index]?.setAttribute("hidden", "");
					index = (index + 1) % roles.length;
					roles[index]?.removeAttribute("hidden");
					synchronize();
				}, 500);
			}, 4_500);
		};

		enabled.addEventListener("change", synchronize);
		document.addEventListener("visibilitychange", synchronize);
		synchronize();
	}
}
