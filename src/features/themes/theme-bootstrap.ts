(() => {
	const root = document.documentElement.dataset;
	const system = matchMedia("(prefers-color-scheme: dark)");
	const systemTheme = () => system.matches ? "dark" : "light";
	const key = "theme-preference";

	try {
		const saved = localStorage[key];
		if (saved === "light" || saved === "dark") root.theme = saved;
	} catch {}

	function sync() {
		const theme = root.theme ?? systemTheme();
		root.themePreference = root.theme ?? "system";
		document.querySelector("[data-theme-color]")?.setAttribute("content", theme === "dark" ? "#000000" : "#ffffff");

		for (const button of document.querySelectorAll("button")) {
			const preference = button.dataset.themePreference;
			if (!preference) continue;

			button.ariaPressed = String(preference === theme);

			button.onclick ??= () => {
				if (preference === systemTheme()) delete root.theme;
				else root.theme = preference;

				try {
					if (root.theme) localStorage[key] = preference;
					else delete localStorage[key];
				} catch {}

				sync();
			};
		}
	}

	sync();
	system.onchange = sync;
	document.addEventListener("DOMContentLoaded", sync);
})();
