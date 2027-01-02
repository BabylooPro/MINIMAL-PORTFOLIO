import assert from "node:assert/strict";
import test from "node:test";
import { getRouteFromPathname } from "@/app/routing/routes.ts";

// TEST FOR ROOT PORTFOLIO ROUTE
test("resolves the root portfolio route", () => {
	// ACT & ASSERT - RESOLVE THE BARE PATH TO THE ROOT PAGE
	assert.deepEqual(getRouteFromPathname("/"), { kind: "root" });
});

// TEST FOR LOCALIZED PORTFOLIO ROUTES
test("resolves localized portfolio routes", () => {
	// ACT & ASSERT - RESOLVE THE FRENCH PATH TO ITS PORTFOLIO
	assert.deepEqual(getRouteFromPathname("/fr/"), { kind: "locale", locale: "fr" });
});

// TEST FOR LOCALIZED LEGAL PAGES
test("resolves localized legal routes", () => {
	// ACT & ASSERT - RESOLVE THE GERMAN LEGAL PATH AND LOCALE
	assert.deepEqual(getRouteFromPathname("/de/legal/"), { kind: "legal", locale: "de", page: "legal" });
});

// TEST FOR UNKNOWN PATHS WITH AND WITHOUT A LOCALE
test("rejects unknown paths", () => {
	// ACT & ASSERT - PRESERVE THE REQUESTED LOCALE OR FALL BACK TO ENGLISH
	assert.deepEqual(getRouteFromPathname("/unknown/"), { kind: "not-found", locale: "en" });
	assert.deepEqual(getRouteFromPathname("/fr/unknown/"), { kind: "not-found", locale: "fr" });
});
