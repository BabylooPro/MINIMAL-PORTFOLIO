import { expect } from "@playwright/test";
import { closePage, openPage, test } from "./coverage";
import { expectOverlayStack, revealBelowStickyHeader } from "./helpers";

// TEST FOR DESKTOP FOOTER TOOLTIP TIMING AND KEYBOARD ACCESS
test("uses a single standard desktop trigger for footer tooltips", async ({ page }) => {
	// ARRANGE - LOCATE THE FOOTER VERSION TRIGGER ON DESKTOP
	await page.setViewportSize({ width: 1_280, height: 800 });
	await page.goto("/en/");

	const trigger = page.locator('[data-tooltip-trigger][aria-describedby="footer-version"]');
	const tooltip = page.locator("#footer-version");

	// ASSERT - CHECK THE ACCESSIBLE NAME AND TOOLTIP RELATIONSHIP
	await expect(trigger).toHaveAttribute("aria-label", "Project version");
	await expect(trigger).not.toHaveAttribute("aria-expanded", /.+/);
	await expect(tooltip).toHaveAttribute("role", "tooltip");
	await expect(tooltip.locator("a, button, input, select, textarea")).toHaveCount(0);
	await expect(page.locator("[data-tooltip] summary")).toHaveCount(0);

	// ARRANGE - REVEAL THE TRIGGER AND CONTROL HOVER TIMING
	await revealBelowStickyHeader(trigger);

	await page.clock.install();

	// ACT - HOVER OVER THE TRIGGER
	await trigger.hover();

	// ASSERT - KEEP THE TOOLTIP HIDDEN DURING THE DELAY
	await expect(tooltip).toHaveCSS("opacity", "0");

	// ACT - ADVANCE TO THE HOVER DEADLINE
	await page.clock.fastForward(300);

	// ASSERT - SHOW THE TOOLTIP
	await expect(tooltip).toHaveCSS("opacity", "1");

	// ACT - MOVE THE POINTER ONTO THE TOOLTIP
	await tooltip.hover();
	await page.clock.fastForward(200);

	// ASSERT - KEEP THE DESCRIPTION VISIBLE
	await expect(tooltip).toHaveCSS("opacity", "1");

	// ACT - PRESS ESCAPE
	await page.keyboard.press("Escape");

	// ASSERT - DISMISS THE DESCRIPTION
	await expect(tooltip).toHaveCSS("opacity", "0");

	// ACT - MOVE AWAY AND FOCUS THE TRIGGER
	await page.mouse.move(0, 0);
	await trigger.evaluate((element) => (element as HTMLButtonElement).focus());

	// ASSERT - SHOW THE KEYBOARD DESCRIPTION
	await expect(tooltip).toHaveCSS("opacity", "1");
});

// TEST FOR TAP-TO-TOGGLE FOOTER DETAILS ON TABLETS
test("opens footer tooltips as toggletips on tablet touch input", async ({ browser }) => {
	// ARRANGE - LOAD THE FOOTER IN A TOUCH TABLET CONTEXT
	const context = await browser.newContext({
		hasTouch: true,
		isMobile: true,
		viewport: { width: 820, height: 1_180 },
	});

	const page = await openPage(context);

	await page.goto("/en/");

	const trigger = page.locator('[data-tooltip-trigger][aria-controls="footer-version"]');
	const tooltip = page.locator("#footer-version");

	// ASSERT - CHECK TOUCH SEMANTICS AND THE INITIAL CLOSED STATE
	await expect(trigger).toBeVisible();
	await expect(trigger).toHaveAttribute("aria-expanded", "false");
	await expect(tooltip).toHaveAttribute("role", "status");
	await expect(tooltip).toHaveAttribute("aria-live", "polite");
	await expect(tooltip).toHaveAttribute("aria-hidden", "true");

	// ACT - ACTIVATE THE VERSION TRIGGER
	await trigger.click();

	// ASSERT - EXPOSE THE EXPANDED DESCRIPTION
	await expect(trigger).toHaveAttribute("aria-expanded", "true");
	await expect(tooltip).toHaveAttribute("aria-hidden", "false");
	await expect(tooltip).toHaveCSS("opacity", "1");

	// ACT - TAP OUTSIDE THE TOOLTIP
	await page.mouse.click(5, 5);

	// ASSERT - RESET THE TRIGGER AND HIDE THE PANEL
	await expect(trigger).toHaveAttribute("aria-expanded", "false");
	await expect(tooltip).toHaveAttribute("aria-hidden", "true");

	await closePage(page);
});

// TEST FOR FOOTER TOOLTIP BOUNDS ACROSS TOUCH VIEWPORTS
test("keeps footer tooltips inside every touch viewport", async ({ browser }) => {
	// ARRANGE - OPEN THE LOCALIZED FOOTER IN EACH TOUCH VIEWPORT
	for (const { locale, viewport } of [
		{ locale: "en", viewport: { width: 390, height: 844 } },
		{ locale: "fr", viewport: { width: 1_125, height: 844 } },
	]) {
		const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport });
		const page = await openPage(context);

		await page.goto(`/${locale}/`);

		const trigger = page.locator('[data-tooltip-trigger][aria-controls="footer-version"]');
		await revealBelowStickyHeader(trigger);

		// ACT - ACTIVATE THE FOOTER TOOLTIP
		await trigger.click();

		// ASSERT - CHECK EXPANSION, STACKING AND VIEWPORT MARGINS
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

		// ACT - DISMISS WITH ESCAPE
		await page.keyboard.press("Escape");

		// ASSERT - RESET THE EXPANDED STATE
		await expect(trigger).toHaveAttribute("aria-expanded", "false");

		await closePage(page);
	}
});

// TEST FOR TOUCH INPUT ON A DEVICE REPORTING A DESKTOP POINTER
test("opens overlays by tap on a device that reports desktop pointer capabilities", async ({ browser }) => {
	// ARRANGE - SIMULATE DESKTOP POINTER CAPABILITIES ON A TOUCH DEVICE
	const context = await browser.newContext({ viewport: { width: 1_280, height: 800 }, hasTouch: true });

	await context.addInitScript(() => {
		const native = window.matchMedia.bind(window);

		window.matchMedia = (query) => {
			const real = native(query);
			if (!query.includes("hover: hover") && !query.includes("(hover)")) return real;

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

	const page = await openPage(context);
	await page.goto("/en/");

	// ASSERT - VERIFY THE REPORTED POINTER MODE
	await expect(page.locator("[data-header-space]")).toHaveAttribute("style", /height:/);
	await expect(page.locator("[data-header-scroll-content]")).toBeVisible();

	expect(await page.evaluate(() => matchMedia("(min-width: 40rem) and (hover: hover) and (pointer: fine)").matches)).toBe(true);

	// ARRANGE - PREPARE TOUCH EVENTS AND LOCATE THE TOOLTIP
	async function tap(locator: ReturnType<typeof page.locator>): Promise<void> {
		await revealBelowStickyHeader(locator);

		const box = await locator.boundingBox();
		if (!box) throw new Error("The tap target must be laid out.");

		await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
	}

	const tooltipTrigger = page.locator("[data-tooltip-trigger]").first();
	const tooltipPanel = page.locator("[data-tooltip-panel]").first();

	// ASSERT - START WITH DESKTOP TOOLTIP SEMANTICS
	await expect(tooltipPanel).toHaveAttribute("role", "tooltip");

	// ACT - TAP THE TOOLTIP TRIGGER
	await tap(tooltipTrigger);

	// ASSERT - OPEN THE TOOLTIP
	await expect(tooltipPanel).toHaveAttribute("data-open", "true");

	// ACT - TAP THE SAME TRIGGER AGAIN
	await tap(tooltipTrigger);

	// ASSERT - CLOSE THE TOOLTIP
	await expect(tooltipPanel).not.toHaveAttribute("data-open", "true");

	// ACT - TAP THE POPOVER TRIGGER
	await tap(page.locator("[data-popover-trigger]").first());

	// ASSERT - REVEAL THE POPOVER
	await expect(page.locator("[data-popover-panel]").first()).toBeVisible();

	// ACT - DISMISS THE PANEL AND SWITCH TO MOUSE HOVER
	await page.keyboard.press("Escape");
	await tooltipTrigger.scrollIntoViewIfNeeded();
	await page.mouse.move(5, 5);
	await tooltipTrigger.hover();

	// ASSERT - RESTORE THE DESKTOP HOVER BEHAVIOR
	await expect(tooltipPanel).toHaveAttribute("data-open", "true");

	await closePage(page);
});
