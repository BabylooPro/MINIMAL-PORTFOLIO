import { expect } from "@playwright/test";
import { test } from "./coverage";

test("keeps the content anchored while the sticky header collapses and expands", async ({ page }) => {
	const details = page.locator("[data-header-scroll-hidden][data-ready]");
	const contentTop = () => page.locator("main").evaluate((main) => main.getBoundingClientRect().top + scrollY);
	const scrollToY = (top: number) => page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), top);

	for (const width of [320, 390, 1_280]) {
		await page.setViewportSize({ width, height: 800 });
		await page.goto("/fr/");
		await expect(details).toBeVisible();
		const initialTop = await contentTop();

		await scrollToY(width < 640 ? 25 : 180);
		await expect(details).toHaveCSS("height", "0px");
		expect(await contentTop()).toBeCloseTo(initialTop);

		await scrollToY(0);
		await expect(details).toHaveCSS("opacity", "1");
		expect(await contentTop()).toBeCloseTo(initialTop);
	}
});

test("keeps the mobile role stable when reduced motion is requested", async ({ page }) => {
	await page.clock.install();
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/en/");

	const visibleRole = page.locator("[data-mobile-role]:not([hidden])");
	const initialRole = await visibleRole.textContent();

	if (!initialRole) throw new Error("The mobile role rotator needs a visible initial role.");

	await page.clock.fastForward(5_100);
	await expect(visibleRole).toHaveText(initialRole);

	const allRoles = page.locator("[data-mobile-role]");
	const roleCount = await allRoles.count();
	expect(roleCount).toBeGreaterThan(1);

	for (let index = 0; index < roleCount; index += 1) await expect(allRoles.nth(index)).toBeVisible();
});

test("morphs the desktop identity in step with the scroll position", async ({ page }) => {
	await page.goto("/en/");
	await page.locator("[data-header-scroll-hidden][data-ready]").waitFor();

	const nameScale = () => page.locator("[data-header-morph='name']").evaluate((element) => Number(getComputedStyle(element).scale));
	const scrollToY = (top: number) => page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), top);

	await scrollToY(140);
	await expect.poll(nameScale).toBeLessThan(1);
	expect(await nameScale()).toBeGreaterThan(2 / 3);

	await scrollToY(200);
	await expect.poll(nameScale).toBeCloseTo(2 / 3);

	const misalignment = await page.evaluate(() => {
		function box(selector: string, isText: boolean) {
			const element = document.querySelector(selector);
			if (!element) throw new Error(`${selector} must be rendered.`);
			if (!isText) return element.getBoundingClientRect();

			const range = document.createRange();
			range.selectNodeContents(element);
			return range.getBoundingClientRect();
		}

		const pairs = [
			["[data-header-morph='avatar']", "[data-header-compact-identity] > div", false],
			["[data-header-morph='name']", "[data-header-compact-identity] p:first-of-type", true],
			["[data-header-morph='role']", "[data-header-compact-identity] p:last-of-type", true],
		] as const;

		return pairs.flatMap(([expanded, compact, isText]) => {
			const from = box(expanded, isText);
			const to = box(compact, isText);

			return [from.left - to.left, from.width - to.width, from.top + from.height / 2 - (to.top + to.height / 2)].map(Math.abs);
		});
	});

	expect(Math.max(...misalignment)).toBeLessThan(1);

	await scrollToY(0);
	await expect.poll(nameScale).toBe(1);
});

test("keeps language and theme options aligned when the selection changes", async ({ page }) => {
	await page.goto("/en/");

	const options = page.locator("header a[hreflang], footer button[data-theme-preference]");
	const positions = () => options.evaluateAll((elements) => elements.map((element) => {
		const { x, width } = element.getBoundingClientRect();
		return [x, width];
	}));
	const initial = await positions();

	for (const theme of ["light", "dark", "light"]) {
		await page.locator(`button[data-theme-preference="${theme}"]`).click();
		expect(await positions()).toEqual(initial);
	}

	for (const locale of ["fr", "de", "en"]) {
		await page.locator(`a[hreflang="${locale}"]`).click();
		await expect(page.locator("html")).toHaveAttribute("lang", locale);
		expect(await positions()).toEqual(initial);
	}
});

test("selects the system theme on load and follows changes until a manual override", async ({ page }) => {
	await page.emulateMedia({ colorScheme: "dark" });
	await page.goto("/en/");

	const buttons = page.locator("footer button[data-theme-preference]");
	const selected = page.locator("footer").getByRole("button", { pressed: true });
	const themeColor = page.locator("meta[data-theme-color]");
	await expect(buttons).toHaveCount(2);
	await expect(selected).toHaveAccessibleName("Dark");
	await expect(themeColor).toHaveAttribute("content", "#000000");

	await page.emulateMedia({ colorScheme: "light" });
	await expect(selected).toHaveAccessibleName("Light");
	await expect(themeColor).toHaveAttribute("content", "#ffffff");

	await page.getByRole("button", { name: "Dark" }).click();
	await page.reload();
	await expect(selected).toHaveAccessibleName("Dark");
	await page.emulateMedia({ colorScheme: "dark" });
	await page.emulateMedia({ colorScheme: "light" });
	await expect(selected).toHaveAccessibleName("Dark");

	await page.getByRole("button", { name: "Light" }).click();
	await expect(selected).toHaveAccessibleName("Light");
	expect(await page.evaluate(() => localStorage.getItem("theme-preference"))).toBeNull();
	await page.emulateMedia({ colorScheme: "dark" });
	await expect(selected).toHaveAccessibleName("Dark");
});

test("persists the theme and applies desktop and mobile header states", async ({ page }) => {
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("/en/");

	await page.getByRole("button", { name: "Dark" }).click();
	await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

	await page.reload();
	await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

	await page.evaluate(() => window.scrollTo(0, 200));
	await expect(page.locator("[data-page-header]")).toHaveAttribute("data-fully-compact", "");

	await page.setViewportSize({ width: 390, height: 844 });
	await page.evaluate(() => window.scrollTo(0, 100));
	await expect(page.locator("[data-header-scroll-hidden]")).toHaveAttribute("data-collapsed", "");
});
