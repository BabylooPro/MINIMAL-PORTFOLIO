import { expect, test } from "@playwright/test";
import { expectOverlayStack, revealBelowStickyHeader } from "./helpers";

test("shows localized language skills without tooltips", async ({ page }) => {
	for (const [locale, skills] of [
		["en", ["Listening", "Reading", "Speaking", "Writing"]],
		["fr", ["Écouter", "Lire", "Parler", "Écrire"]],
		["de", ["Hören", "Lesen", "Sprechen", "Schreiben"]],
	] as const) {
		await page.goto(`/${locale}/`);
		const section = page.locator('section[aria-labelledby="languages-title"]');
		await expect(section.locator("button, [data-tooltip]")).toHaveCount(0);
		const rows = section.locator("ul > li > ul");
		await expect(rows).toHaveCount(3);
		for (const [index, labels] of [skills, skills, skills.slice(0, 2)].entries()) {
			const row = rows.nth(index);
			await expect(row.locator("li")).toHaveCount(labels.length);
			await expect(row).toHaveText(labels.join(", "), { useInnerText: true });
			await expect(row.locator('svg[aria-hidden="true"]')).toHaveCount(labels.length);
		}
	}
});

test("uses a single standard desktop trigger for footer tooltips", async ({ page }) => {
	await page.setViewportSize({ width: 1_280, height: 800 });
	await page.goto("/en/");

	const trigger = page.locator('[data-tooltip-trigger][aria-describedby="footer-version"]');
	const tooltip = page.locator("#footer-version");

	await expect(trigger).toHaveAttribute("aria-label", "Project version");
	await expect(trigger).not.toHaveAttribute("aria-expanded", /.+/);
	await expect(tooltip).toHaveAttribute("role", "tooltip");
	await expect(tooltip.locator("a, button, input, select, textarea")).toHaveCount(0);
	await expect(page.locator("[data-tooltip] summary")).toHaveCount(0);

	await revealBelowStickyHeader(trigger);
	await page.clock.install();
	await trigger.hover();
	await expect(tooltip).toHaveCSS("opacity", "0");
	await page.clock.fastForward(300);
	await expect(tooltip).toHaveCSS("opacity", "1");
	await tooltip.hover();
	await page.clock.fastForward(200);
	await expect(tooltip).toHaveCSS("opacity", "1");

	await page.keyboard.press("Escape");
	await expect(tooltip).toHaveCSS("opacity", "0");
	await page.mouse.move(0, 0);
	await trigger.evaluate((element) => (element as HTMLButtonElement).focus());
	await expect(tooltip).toHaveCSS("opacity", "1");
});

test("opens footer tooltips as toggletips on tablet touch input", async ({ browser }) => {
	const context = await browser.newContext({
		hasTouch: true,
		isMobile: true,
		viewport: { width: 820, height: 1_180 },
	});
	const page = await context.newPage();

	await page.goto("/en/");
	const trigger = page.locator('[data-tooltip-trigger][aria-controls="footer-version"]');
	const tooltip = page.locator("#footer-version");
	await expect(trigger).toBeVisible();
	await expect(trigger).toHaveAttribute("aria-expanded", "false");
	await expect(tooltip).toHaveAttribute("role", "status");
	await expect(tooltip).toHaveAttribute("aria-live", "polite");
	await expect(tooltip).toHaveAttribute("aria-hidden", "true");

	await trigger.click();
	await expect(trigger).toHaveAttribute("aria-expanded", "true");
	await expect(tooltip).toHaveAttribute("aria-hidden", "false");
	await expect(tooltip).toHaveCSS("opacity", "1");
	await page.mouse.click(5, 5);
	await expect(trigger).toHaveAttribute("aria-expanded", "false");
	await expect(tooltip).toHaveAttribute("aria-hidden", "true");

	await context.close();
});

test("keeps footer tooltips inside every touch viewport", async ({ browser }) => {
	for (const { locale, viewport } of [
		{ locale: "en", viewport: { width: 390, height: 844 } },
		{ locale: "fr", viewport: { width: 1_125, height: 844 } },
	]) {
		const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport });
		const page = await context.newPage();

		await page.goto(`/${locale}/`);

		const trigger = page.locator('[data-tooltip-trigger][aria-controls="footer-version"]');
		await revealBelowStickyHeader(trigger);
		await trigger.click();

		const tooltip = page.locator("#footer-version");
		await expect(trigger).toHaveAttribute("aria-expanded", "true");
		await expect(tooltip).toHaveCSS("opacity", "1");

		await expectOverlayStack(page, "#footer-version");

		const bounds = await tooltip.evaluate((element) => {
			const { left, right } = element.getBoundingClientRect();
			return { left, right, viewportWidth: window.innerWidth };
		});

		expect(bounds.left).toBeGreaterThanOrEqual(16);
		expect(bounds.right).toBeLessThanOrEqual(bounds.viewportWidth - 16);

		await page.keyboard.press("Escape");
		await expect(trigger).toHaveAttribute("aria-expanded", "false");

		await context.close();
	}
});

test("opens overlays by tap on a device that reports desktop pointer capabilities", async ({ browser }) => {
	const context = await browser.newContext({ viewport: { width: 1_280, height: 800 }, hasTouch: true });
	await context.addInitScript(() => {
		const native = window.matchMedia.bind(window);
		window.matchMedia = (query) => {
			const real = native(query);
			if (!query.includes("hover: hover")) return real;

			return {
				media: query,
				matches: true,
				onchange: null,
				addEventListener: (...args: Parameters<MediaQueryList["addEventListener"]>) => real.addEventListener(...args),
				removeEventListener: (...args: Parameters<MediaQueryList["removeEventListener"]>) => real.removeEventListener(...args),
				addListener: (...args: Parameters<MediaQueryList["addListener"]>) => real.addListener(...args),
				removeListener: (...args: Parameters<MediaQueryList["removeListener"]>) => real.removeListener(...args),
				dispatchEvent: (...args: Parameters<MediaQueryList["dispatchEvent"]>) => real.dispatchEvent(...args),
			} as MediaQueryList;
		};
	});

	const page = await context.newPage();
	await page.goto("/en/");


	await page.locator("[data-header-scroll-hidden][data-ready]").waitFor();

	expect(await page.evaluate(() => matchMedia("(min-width: 40rem) and (hover: hover) and (pointer: fine)").matches)).toBe(true);

	async function tap(locator: ReturnType<typeof page.locator>): Promise<void> {
		await revealBelowStickyHeader(locator);

		const box = await locator.boundingBox();
		if (!box) throw new Error("The tap target must be laid out.");

		await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
	}

	const tooltipTrigger = page.locator("[data-tooltip-trigger]").first();
	const tooltipPanel = page.locator("[data-tooltip-panel]").first();

	await tap(tooltipTrigger);
	await expect(tooltipPanel).toHaveAttribute("data-open", "true");

	await tap(tooltipTrigger);
	await expect(tooltipPanel).not.toHaveAttribute("data-open", "true");

	await tap(page.locator("[data-popover-trigger]").first());
	await expect(page.locator("[data-popover-panel]").first()).toBeVisible();

	await page.keyboard.press("Escape");
	await tooltipTrigger.scrollIntoViewIfNeeded();
	await page.mouse.move(5, 5);
	await tooltipTrigger.hover();
	await expect(tooltipPanel).toHaveAttribute("data-open", "true");

	await context.close();
});
