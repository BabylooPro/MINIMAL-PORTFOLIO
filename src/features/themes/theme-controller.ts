export function initializeThemeController(): void {
	const systemTheme = matchMedia("(prefers-color-scheme: dark)");
	const themeColor = document.querySelector<HTMLMetaElement>("meta[data-theme-color]");
	const controls = document.querySelectorAll<HTMLButtonElement>("button[data-theme-preference]");
	const root = document.documentElement;

	function systemPreference() {
		return systemTheme.matches ? "dark" : "light";
	}

	function syncTheme(): void {
		const theme = root.dataset.theme ?? systemPreference();
		themeColor?.setAttribute("content", theme === "dark" ? "#000000" : "#ffffff");

		for (const control of controls) {
			control.setAttribute("aria-pressed", String(control.dataset.themePreference === theme));
		}
	}

	for (const control of controls) {
		control.addEventListener("click", () => {
			const theme = control.dataset.themePreference;
			if (theme !== "light" && theme !== "dark") return;

			const automatic = theme === systemPreference();
			if (automatic) delete root.dataset.theme;
			else root.dataset.theme = theme;
			root.dataset.themePreference = automatic ? "system" : theme;

			try {
				if (automatic) localStorage.removeItem("theme-preference");
				else localStorage.setItem("theme-preference", theme);
			} catch {
				// SESSION ONLY
			}

			syncTheme();
		});
	}

	systemTheme.addEventListener("change", () => {
		if (!root.dataset.theme) syncTheme();
	});

	syncTheme();
}
