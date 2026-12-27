import {
	defaultLocale, getLegalPageFromPathname, getLocaleFromPathname,
	type LegalPageId, type Locale
} from "@/src/lib/i18n/config";
import type { Dictionary } from "@/src/lib/i18n/dictionaries";

export type AppRoute =
	| { kind: "root" }
	| { kind: "locale"; locale: Locale }
	| { kind: "legal"; locale: Locale; page: LegalPageId }
	| { kind: "not-found"; locale: Locale };

export function getRouteFromPathname(pathname: string): AppRoute {
	const segmentCount = pathname.split("/").filter(Boolean).length;
	if (segmentCount === 0) return { kind: "root" };

	const locale = getLocaleFromPathname(pathname);
	const page = getLegalPageFromPathname(pathname);
	if (locale && page) return { kind: "legal", locale, page };

	return locale && segmentCount === 1 ? { kind: "locale", locale } : { kind: "not-found", locale: locale ?? defaultLocale };
}

export function getRouteLocale(route: AppRoute): Locale {
	return route.kind === "root" ? defaultLocale : route.locale;
}

export function getRouteTitle(route: AppRoute, dictionary: Dictionary): string {
	if (route.kind === "legal") return `${dictionary.messages.legalPages[route.page].title} | ${dictionary.portfolio.name}`;
	return route.kind === "not-found" ? `${dictionary.messages.notFound.title} | ${dictionary.portfolio.name}` : dictionary.messages.meta.title;
}
