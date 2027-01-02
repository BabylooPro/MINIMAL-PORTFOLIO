import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { type BrowserContext, test as base, type Page } from "@playwright/test";
import { CoverageReport } from "monocart-coverage-reports";

const report = new CoverageReport({
	outputDir: ".cache/browser",
	reports: ["lcovonly"],
	entryFilter: (entry) => entry.url.endsWith("/dist/server/entry.js") || entry.url.includes("/.cache/client/assets/"),
});

function collectCoverage(page: Page) {
	return process.env.BROWSER_COVERAGE === "1" && page.context().browser()?.browserType().name() === "chromium";
}

async function startCoverage(page: Page) {
	if (collectCoverage(page)) await page.coverage.startJSCoverage({ resetOnNavigation: false });
	return page;
}

async function saveCoverage(page: Page) {
	if (!collectCoverage(page)) return;

	const entries = await page.coverage.stopJSCoverage();

	for (const entry of entries) {
		if (!entry.url.startsWith("http://127.0.0.1:4174/assets/") || !entry.url.endsWith(".js")) continue;

		const file = path.join(".cache/client/assets", path.basename(entry.url));
		const sourceMap = JSON.parse(await readFile(`${file}.map`, "utf8"));

		await report.add([{ ...entry, url: pathToFileURL(file).href, sourceMap }]);
	}
}

export const test = base.extend({
	page: async ({ page, javaScriptEnabled }, use) => {
		if (javaScriptEnabled === false) return use(page);

		await use(await startCoverage(page));
		await saveCoverage(page);
	},
});

export async function openPage(context: BrowserContext) {
	return startCoverage(await context.newPage());
}

export async function closePage(page: Page) {
	await saveCoverage(page);
	await page.context().close();
}

if (import.meta.main) {
	await report.addFromDir(".cache/prerender");
	await report.generate();
}
