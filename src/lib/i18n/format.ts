import type { Locale } from "@/src/lib/i18n/config";
import { localeConfigs } from "@/src/lib/i18n/config";
import type { DatePrecision } from "@/src/types/portfolio";

function parsePortfolioDate(value: string): Date {
	if (/^\d{4}$/.test(value)) return new Date(`${value}-01-01T00:00:00Z`);

	if (/^\d{4}-\d{2}$/.test(value)) {
		const month = Number(value.slice(5));
		if (month >= 1 && month <= 12) return new Date(`${value}-01T00:00:00Z`);
	}

	throw new Error(`Invalid portfolio date: ${value}`);
}

function capitalizeFrenchDate(value: string): string {
	return value.replace(/^./u, (firstCharacter) => firstCharacter.toLocaleUpperCase("fr-CH"));
}

export function formatPortfolioDate(locale: Locale, value: string, precision: DatePrecision, month: "short" | "long" = "short"): string {
	const formatter = new Intl.DateTimeFormat(
		localeConfigs[locale].intlLocale,
		precision === "year" ? { year: "numeric", timeZone: "UTC" } : { month, year: "numeric", timeZone: "UTC" },
	);

	return formatter.format(parsePortfolioDate(value));
}

export function formatSideProjectDate(locale: Locale, value: string): string {
	const formattedDate = formatPortfolioDate(locale, new Date(value).toISOString().slice(0, 7), "month");
	return locale === "fr" ? capitalizeFrenchDate(formattedDate) : formattedDate;
}

export function isValidPortfolioDate(value: string, precision: DatePrecision): boolean {
	if (precision === "year" && !/^\d{4}$/.test(value)) return false;
	if (precision === "month" && !/^\d{4}-\d{2}$/.test(value)) return false;

	try {
		parsePortfolioDate(value);
		return true;
	} catch {
		return false;
	}
}
