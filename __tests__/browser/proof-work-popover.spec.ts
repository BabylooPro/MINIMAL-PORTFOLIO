import { expect } from "@playwright/test";
import { closePage, openPage, test } from "./coverage";
import { expectOverlayStack, revealBelowStickyHeader } from "./helpers";

test("keeps the Proof Work link reachable in a short window without making hover modal", async ({ page }) => {
	await page.setViewportSize({ width: 932, height: 430 });
	await page.goto("/fr/");
	const trigger = page.locator("[data-popover-trigger]");
	const panel = page.locator("#proof-work");
	const link = panel.getByRole("link");
	const reachable = () => link.evaluate((anchor) => {
		const { x, y, width, height } = anchor.getBoundingClientRect();
		return [0.1, 0.5, 0.9].every((ratio) => anchor.contains(document.elementFromPoint(x + width * ratio, y + height / 2)));
	});

	// LOCATOR ACTIONS SCROLL THE TRIGGER'S SCROLL MARGIN INTO VIEW
	const box = await trigger.boundingBox();
	if (!box) throw new Error("Missing Proof Work trigger");
	const x = box.x + box.width / 2;
	const y = box.y + box.height / 2;
	const content = page.locator("main");
	const initial = await content.boundingBox();
	await page.mouse.move(x, y);
	await expect(panel).toBeVisible();
	await expect(page.locator(":modal")).toHaveCount(0);
	expect(await reachable()).toBe(true);
	const target = await link.boundingBox();
	if (!target) throw new Error("Missing YouTube link");
	await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 4 });
	await expect(link).toBeVisible();
	await page.mouse.click(x, y);
	await expect(page.locator("dialog:modal")).toBeVisible();
	expect(await content.boundingBox()).toEqual(initial);
	expect(await reachable()).toBe(true);
	await expect(panel.getByRole("button")).toBeFocused();
	await page.keyboard.press("Tab");
	await expect(link).toBeFocused();
	await page.keyboard.press("Shift+Tab");
	await expect(panel.getByRole("button")).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(trigger).toBeFocused();
	await expect(panel).toBeHidden();
	expect(await page.evaluate(() => scrollY)).toBe(0);

	await page.keyboard.press("Enter");
	await expect(panel).toBeVisible();
	await page.setViewportSize({ width: 430, height: 932 });
	await expect(panel).toBeHidden();
	expect(await content.evaluate((element) => element.getBoundingClientRect().width)).toBeLessThan(430);
});

test("opens Proof Work above the trigger when the upper gap fits the panel", async ({ page }) => {
	await page.setViewportSize({ width: 932, height: 500 });
	await page.goto("/de/");
	const trigger = page.locator("[data-popover-trigger]");
	// SIMULATE A LONGER LOCALIZED INTRO WITHOUT CHANGING THE PAGE STYLES
	await page.locator("#profile .readable").evaluate((summary) => summary.after(summary.cloneNode(true)));
	const box = await trigger.boundingBox();
	if (!box) throw new Error("Missing Proof Work trigger");
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	const panel = page.locator("#proof-work");
	await expect(panel).toBeVisible();
	await expect(page.locator(":modal")).toHaveCount(0);
	expect(await panel.evaluate((element) => {
		const box = element.getBoundingClientRect();
		const top = document.querySelector("[data-popover-trigger]")?.getBoundingClientRect().top;
		const header = document.querySelector("header")?.getBoundingClientRect().bottom;
		return header !== undefined && top !== undefined && box.top > header && box.bottom < top;
	})).toBe(true);
});

test("keeps the mobile Proof Work popover above the sticky header and restores focus", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 250 });
	await page.goto("/en/");

	const trigger = page.locator("[data-popover-trigger]");
	await revealBelowStickyHeader(trigger);
	await trigger.click();

	const popover = page.locator("#proof-work");
	const closeButton = popover.getByRole("button", { name: "Close" });

	await expect(trigger).toHaveAttribute("aria-expanded", "true");
	await expect(popover).toBeVisible();
	await expect(popover).not.toHaveAttribute("role", /.+/);
	await expect(popover).not.toHaveAttribute("aria-label", /.+/);
	await expect(trigger).toHaveAttribute("aria-label", "About Proof of Work");
	await expect(popover).toHaveCSS("border-left-width", "1px");
	await expect(popover).toHaveCSS("border-right-width", "1px");
	await expect(page.locator("[data-popover-backdrop]")).toBeVisible();

	expect(
		await page.evaluate(() => {
			const backdrop = document.querySelector<HTMLElement>("[data-popover-backdrop]");
			const activeCard = document.querySelector<HTMLElement>("[data-proof-work-active-card]");
			if (!backdrop || !activeCard) throw new Error("The Proof Work backdrop and active card must be rendered.");

			return { blurLayer: getComputedStyle(backdrop).zIndex, activeCard: getComputedStyle(activeCard).zIndex };
		}),
	).toEqual({ blurLayer: "20", activeCard: "10" });

	expect(
		await page.evaluate(() => {
			const header = document.querySelector<HTMLElement>("[data-page-header-shell]");
			const panel = document.querySelector<HTMLElement>("#proof-work");
			if (!header || !panel) throw new Error("The header and Proof Work popover must be rendered.");

			const headerBox = header.getBoundingClientRect();
			const panelBox = panel.getBoundingClientRect();
			const left = Math.max(headerBox.left, panelBox.left);
			const right = Math.min(headerBox.right, panelBox.right);
			const top = Math.max(headerBox.top, panelBox.top);
			const bottom = Math.min(headerBox.bottom, panelBox.bottom);

			if (right <= left || bottom <= top) throw new Error("The mobile popover must overlap the sticky header in this test.");

			const topmostElement = document.elementFromPoint(left + (right - left) / 2, top + (bottom - top) / 2);
			return Boolean(topmostElement && panel.contains(topmostElement));
		}),
	).toBe(true);

	expect(await popover.evaluate((panel) => ({ panel: getComputedStyle(panel).zIndex, trigger: getComputedStyle(panel.parentElement as HTMLElement).zIndex }))).toEqual({ panel: "50", trigger: "auto" });

	await closeButton.focus();
	await expect(closeButton).toBeFocused();
	await popover.locator("a").focus();
	await expect(popover.locator("a")).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(popover).toBeHidden();
	await expect(trigger).toBeFocused();
	await expect(trigger).toHaveAttribute("aria-expanded", "false");
});

test("blurs only the header details behind the touch Proof Work popover backdrop", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/en/");

	const trigger = page.locator("[data-popover-trigger]");
	const headerBackdrop = page.locator("[data-header-details-backdrop]");

	await expect(headerBackdrop).toBeHidden();

	await revealBelowStickyHeader(trigger);
	const identity = page.locator("[data-header-identity]");
	const initialBox = await identity.boundingBox();
	await trigger.click();
	await expect(page.locator("#proof-work")).toBeVisible();

	await expect(headerBackdrop).toBeVisible();
	expect(await identity.boundingBox()).toEqual(initialBox);
	await expect(headerBackdrop).toHaveCSS("backdrop-filter", "blur(8px)");
	await expect(page.locator("[data-popover-backdrop]")).toHaveCSS("backdrop-filter", "blur(8px)");
	await expect(page.locator("[data-header-scroll-content]")).toHaveCSS("filter", "none");

	expect(
		await page.evaluate(() => {
			const backdrop = document.querySelector<HTMLElement>("[data-header-details-backdrop]");
			const details = document.querySelector<HTMLElement>("[data-header-scroll-content]");
			const header = document.querySelector<HTMLElement>("[data-page-header]");
			const identity = document.querySelector<HTMLElement>("[data-header-identity]");
			if (!backdrop || !details || !header || !identity) throw new Error("The header details backdrop, details, shell and identity must be rendered.");

			const backdropBox = backdrop.getBoundingClientRect();
			const detailsBox = details.getBoundingClientRect();

			return {
				startsAtDetails: backdropBox.top === detailsBox.top,
				coversDetails: backdropBox.bottom >= detailsBox.bottom,
				bleedsSideways: backdropBox.left < detailsBox.left && backdropBox.right > detailsBox.right,
				keepsIdentitySharp: backdropBox.top >= identity.getBoundingClientRect().bottom,
				staysInsideHeader: backdropBox.bottom <= header.getBoundingClientRect().bottom,
			};
		}),
	).toEqual({ startsAtDetails: true, coversDetails: true, bleedsSideways: true, keepsIdentitySharp: true, staysInsideHeader: true });

	await page.keyboard.press("Escape");
	await expect(headerBackdrop).toBeHidden();
});

test("keeps the header details sharp behind the desktop Proof Work popover", async ({ page }) => {
	await page.setViewportSize({ width: 1_280, height: 800 });
	await page.goto("/en/");

	await page.locator("[data-popover-trigger]").click();

	await expect(page.locator("#proof-work")).toBeVisible();
	await expect(page.locator("[data-header-details-backdrop]")).toBeHidden();
});

test("localizes the Proof Work popover close action", async ({ page }) => {
	for (const [locale, closeLabel] of [["en", "Close"], ["fr", "Fermer"], ["de", "Schliessen"]] as const) {
		await page.goto(`/${locale}/`);
		await expect(page.locator("[data-popover-close]")).toHaveAttribute("aria-label", closeLabel);
	}
});

test("temporarily shows the desktop Proof Work popover on hover and pins it on click", async ({ page }) => {
	await page.setViewportSize({ width: 1_280, height: 800 });
	await page.goto("/en/");

	const trigger = page.locator("[data-popover-trigger]");
	const popover = page.locator("#proof-work");

	await page.clock.install({ time: 0 });
	await page.clock.pauseAt(1_000);
	await trigger.hover();
	await expect(popover).toBeVisible();
	await popover.hover();
	await page.clock.fastForward(200);
	await expect(popover.getByRole("link", { name: "YouTube" })).toHaveAttribute("href", /youtube\.com\//);

	await page.mouse.move(0, 0);
	await page.clock.fastForward(150);
	await expect(popover).toBeHidden();
	await trigger.hover();
	await page.clock.fastForward(300);
	await expect(popover).toBeVisible();
	await trigger.click();
	await page.mouse.move(0, 0);
	await page.clock.fastForward(400);
	await expect(popover).toBeVisible();

	await trigger.click();
	await page.clock.fastForward(400);
	await expect(popover).toBeHidden();
	await trigger.click();
	await page.mouse.click(0, 0);
	await expect(popover).toBeHidden();
	await trigger.focus();
	await page.keyboard.press("Enter");
	await expect(popover).toBeVisible();
	await popover.getByRole("link").focus();
	await page.keyboard.press("Escape");
	await expect(trigger).toBeFocused();
	await expect(popover).toBeHidden();
	await trigger.click();
	await expect(trigger).not.toHaveAttribute("aria-haspopup", /.+/);
	await expect(trigger).toHaveAttribute("aria-expanded", "true");
	await expect(popover.getByRole("button", { name: "Close" })).toBeHidden();

	await expectOverlayStack(page, "#proof-work");
});

test("keeps the touch Proof Work popover inside the content column", async ({ browser }) => {
	const context = await browser.newContext({
		hasTouch: true,
		isMobile: true,
		viewport: { width: 1_024, height: 768 },
	});
	const page = await openPage(context);

	await page.goto("/en/");

	const trigger = page.locator("[data-popover-trigger]");
	await revealBelowStickyHeader(trigger);
	await trigger.click();

	const popover = page.locator("#proof-work");
	await expect(popover).toBeVisible();
	await expect(popover.getByRole("button", { name: "Close" })).toBeVisible();

	await page.mouse.click(8, 700);
	await expect(popover).toBeHidden();
	await expect(trigger).toHaveAttribute("aria-expanded", "false");

	await trigger.focus();
	await trigger.click();
	await expect(popover).toBeVisible();

	const bounds = await popover.evaluate((element) => {
		const { left, right, width } = element.getBoundingClientRect();
		return { left, right, viewportWidth: window.innerWidth, width };
	});

	expect(bounds.width).toBeLessThanOrEqual(384);
	expect(bounds.left).toBeGreaterThanOrEqual(16);
	expect(bounds.right).toBeLessThanOrEqual(bounds.viewportWidth - 16);

	await closePage(page);
});

test("keeps Tab and Shift+Tab inside the mobile Proof Work dialog", async ({ page }) => {
	for (const width of [320, 390]) {
		await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
		await page.goto("/en/");
		const trigger = page.locator("[data-popover-trigger]");
		await trigger.click();
		const dialog = page.getByRole("dialog", { name: "Proof of Work" });
		const close = dialog.getByRole("button", { name: "Close" });
		const link = dialog.getByRole("link");
		const position = await page.evaluate(() => scrollY);
		await expect(close).toBeFocused();
		for (const key of ["Tab", "Shift+Tab"]) {
			await page.keyboard.press(key);
			await expect(link).toBeFocused();
			await page.keyboard.press(key);
			await expect(close).toBeFocused();
		}
		await page.keyboard.press("Escape");
		await expect(trigger).toBeFocused();
		expect(await page.evaluate(() => scrollY)).toBe(position);
	}
});
