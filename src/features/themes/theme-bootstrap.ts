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
		for (const button of document.querySelectorAll("button[data-theme-preference]")) {
			button.ariaPressed = String(button.getAttribute("data-theme-preference") === theme);
		}
	}

	sync();
	system.addEventListener("change", sync);
	document.addEventListener("DOMContentLoaded", () => {
		for (const button of document.querySelectorAll("button[data-theme-preference]")) {
			button.addEventListener("click", () => {
				const theme = button.getAttribute("data-theme-preference");
				if (!theme || theme === systemTheme()) delete root.theme;
				else root.theme = theme;
				try {
					if (root.theme) localStorage.setItem(key, root.theme);
					else localStorage.removeItem(key);
				} catch {}
				sync();
			});
		}
		sync();
	});
})();
