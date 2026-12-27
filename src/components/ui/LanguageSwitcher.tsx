import { ChoiceSwitcher } from "@/src/components/ui/ChoiceSwitcher";
import { getLegalPagePath, type LegalPageId, type Locale, localeConfigs, locales } from "@/src/lib/i18n/config";

type LanguageSwitcherProps = {
	currentLocale: Locale;
	label: string;
	page?: LegalPageId;
};

export function LanguageSwitcher({ currentLocale, label, page }: Readonly<LanguageSwitcherProps>) {
	const choices = locales.map((locale) => {
		const config = localeConfigs[locale];
		return {
			id: locale,
			isSelected: locale === currentLocale,
			label: config.shortLabel,
			linkProps: {
				href: page ? getLegalPagePath(locale, page) : config.pathname,
				hrefLang: config.htmlLang,
				lang: config.htmlLang
			}
		};
	});

	return (
		<nav
			aria-label={label}
			className={[
				// BASE
				"print:hidden shrink-0",
				// MOBILE PLACEMENT
				"max-sm:absolute max-sm:top-0 max-sm:right-0",
			].join(" ")}
		>
			<ChoiceSwitcher action="link" choices={choices} />
		</nav>
	);
}
