(() => {
	const root = document.documentElement.dataset;
	const system = matchMedia("(prefers-color-scheme: dark)");
	const systemTheme = () => system.matches ? "dark" : "light";
	const key = "theme-preference";
	try {
		const saved = localStorage.getItem(key);
		if (saved === "light" || saved === "dark") root.theme = saved;
	} catch {}

	function sync() {
		const theme = root.theme ?? systemTheme();
		root.themePreference = root.theme ?? "system";
		document.querySelector("meta[data-theme-color]")?.setAttribute("content", theme === "dark" ? "#000000" : "#ffffff");
		for (const button of document.querySelectorAll("button")) {
			const preference = button.dataset.themePreference;
			if (preference) button.ariaPressed = String(preference === theme);
		}
	}

	sync();
	system.addEventListener("change", sync);
	document.addEventListener("DOMContentLoaded", () => {
		for (const button of document.querySelectorAll("button")) {
			const theme = button.dataset.themePreference;
			if (!theme) continue;
			button.addEventListener("click", () => {
				if (theme === systemTheme()) delete root.theme;
				else root.theme = theme;
				try {
					if (root.theme) localStorage.setItem(key, theme);
					else localStorage.removeItem(key);
				} catch {}
				sync();
			});
		}
		sync();
	});
})();
