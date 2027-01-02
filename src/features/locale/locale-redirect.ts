(() => {
	if (window.location.pathname !== "/") return;

	for (const language of [...(navigator.languages ?? []), navigator.language]) {
		if (typeof language !== "string") continue;

		const [locale] = language.trim().toLowerCase().split("-");
		if (locale === "en") return;

		if (locale === "fr" || locale === "de") {
			window.location.replace(`/${locale}/`);
			return;
		}
	}
})();
