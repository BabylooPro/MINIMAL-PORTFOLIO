import { expect } from "@playwright/test";
import { test } from "./coverage";

// TEST FOR STABLE FOOTER SPACE FOR THE BACK-TO-TOP ARROW
test("reserves the footer arrow slot and reveals it only past the profile", async ({ page }) => {
	// ARRANGE - RECORD FOOTER POSITIONS AT EACH VIEWPORT WIDTH
	for (const width of [320, 390, 640, 768, 1_280]) {
		await page.setViewportSize({ width, height: 844 });
		await page.goto("/fr/");

		const arrow = page.locator("footer [data-back-to-top]");
		const elements = page.locator("footer, footer nav, footer fieldset");
		const positions = () => elements.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().toJSON()));
		const before = await positions();

		// ACT - SCROLL WITHIN THE PROFILE
		await page.evaluate(() => scrollTo({ top: 80, behavior: "instant" }));

		// ASSERT - KEEP THE ARROW HIDDEN
		await expect(arrow).toBeHidden();

		// ACT - APPROACH THE BOTTOM OF THE PAGE
		const height = await page.evaluate(() => document.body.scrollHeight);
		await page.evaluate((bottom) => scrollTo({ top: bottom - innerHeight - 8, behavior: "instant" }), height);

		// ASSERT - VERIFY THE ARROW LABEL, SIZE AND RESERVED SPACE
		await expect(arrow).toBeVisible();
		await expect(arrow).toHaveAccessibleName("Retour en haut de page");

		const size = width < 640 ? "44px" : "36px";
		await expect(arrow).toHaveCSS("width", size);
		await expect(arrow).toHaveCSS("height", size);
		expect(await positions()).toEqual(before);

		// ACT - SCROLL TO THE VERY END
		await page.evaluate((bottom) => scrollTo({ top: bottom, behavior: "instant" }), height);

		// ASSERT - CHECK FOOTER POSITIONS AND BOTTOM SPACING
		expect(await positions()).toEqual(before);
		expect(await page.evaluate(() => document.body.scrollHeight)).toBe(height);

		const gap = await page.evaluate(() => (document.querySelector("footer") as HTMLElement).getBoundingClientRect().top
			- (document.querySelector("main > :last-child") as HTMLElement).getBoundingClientRect().bottom);
		expect(Math.abs(gap - 40)).toBeLessThan(1);

		// ACT - ACTIVATE THE ARROW
		await arrow.click();

		// ASSERT - HIDE THE ARROW WITHOUT SHIFTING THE FOOTER
		await expect(arrow).toBeHidden();
		await expect.poll(positions).toEqual(before);
	}
});

// TEST FOR STABLE LANGUAGE AND THEME CONTROLS
test("keeps language and theme options aligned when the selection changes", async ({ page }) => {
	// ARRANGE - RECORD THE INITIAL POSITIONS OF BOTH OPTION GROUPS
	await page.goto("/en/");

	const options = page.locator("header a[hreflang], footer button[data-theme-preference]");

	const positions = () => options.evaluateAll((elements) => elements.map((element) => {
		const { x, width } = element.getBoundingClientRect();
		return [x, width];
	}));

	const initial = await positions();

	for (const theme of ["light", "dark", "light"]) {
		// ACT - CHANGE THE SELECTED THEME
		await page.locator(`button[data-theme-preference="${theme}"]`).click();

		// ASSERT - KEEP THE ORIGINAL CONTROL POSITIONS
		expect(await positions()).toEqual(initial);
	}

	for (const locale of ["fr", "de", "en"]) {
		// ACT - SWITCH TO THE NEXT LANGUAGE
		await page.locator(`a[hreflang="${locale}"]`).click();

		// ASSERT - CHECK THE LOCALE AND UNCHANGED ALIGNMENT
		await expect(page.locator("html")).toHaveAttribute("lang", locale);
		expect(await positions()).toEqual(initial);
	}
});

// TEST FOR SYSTEM THEME CHANGES AND MANUAL OVERRIDES
test("selects the system theme on load and follows changes until a manual override", async ({ page }) => {
	// ARRANGE - START WITH A DARK SYSTEM PREFERENCE
	await page.emulateMedia({ colorScheme: "dark" });

	// ACT - LOAD THE PORTFOLIO
	await page.goto("/en/");

	const buttons = page.locator("footer button[data-theme-preference]");
	const selected = page.locator("footer").getByRole("button", { pressed: true });
	const themeColor = page.locator("meta[data-theme-color]");

	// ASSERT - CHECK THE SELECTED THEME AND BROWSER COLOR
	await expect(buttons).toHaveCount(2);
	await expect(selected).toHaveAccessibleName("Dark");
	await expect(themeColor).toHaveAttribute("content", "#000000");

	// ACT - SWITCH THE SYSTEM TO LIGHT MODE
	await page.emulateMedia({ colorScheme: "light" });

	// ASSERT - FOLLOW THE NEW SYSTEM COLORS
	await expect(selected).toHaveAccessibleName("Light");
	await expect(themeColor).toHaveAttribute("content", "#ffffff");

	// ACT - SELECT DARK MODE AND RELOAD
	await page.getByRole("button", { name: "Dark" }).click();
	await page.reload();

	// ASSERT - RETAIN THE EXPLICIT CHOICE
	await expect(selected).toHaveAccessibleName("Dark");

	// ACT - CYCLE THE SYSTEM THEME
	await page.emulateMedia({ colorScheme: "dark" });
	await page.emulateMedia({ colorScheme: "light" });

	// ASSERT - KEEP THE MANUAL OVERRIDE
	await expect(selected).toHaveAccessibleName("Dark");

	// ACT - SELECT THE CURRENT SYSTEM THEME
	await page.getByRole("button", { name: "Light" }).click();

	// ASSERT - RESTORE LIGHT MODE
	await expect(selected).toHaveAccessibleName("Light");
	expect(await page.evaluate(() => localStorage.getItem("theme-preference"))).toBeNull();

	// ACT - SWITCH THE SYSTEM BACK TO DARK MODE
	await page.emulateMedia({ colorScheme: "dark" });

	// ASSERT - FOLLOW THE SYSTEM AGAIN
	await expect(selected).toHaveAccessibleName("Dark");
});

// TEST FOR RECOVERY FROM AN INVALID SAVED THEME
test("ignores an invalid saved theme and persists the next explicit choice", async ({ page }) => {
	// ARRANGE - STORE AN INVALID PREFERENCE ON A LIGHT SYSTEM
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("/de/");

	await page.evaluate(() => localStorage.setItem("theme-preference", "invalid"));

	// ACT - RELOAD THE GERMAN PAGE
	await page.reload();

	// ASSERT - FALL BACK TO THE SYSTEM THEME
	const selected = page.locator("footer button[aria-pressed=true]");
	await expect(page.locator("html")).toHaveAttribute("data-theme-preference", "system");
	await expect(selected).toHaveAttribute("data-theme-preference", "light");

	// ACT - CHOOSE DARK MODE
	await page.locator('button[data-theme-preference="dark"]').click();

	// ASSERT - PERSIST THE VALID PREFERENCE
	expect(await page.evaluate(() => localStorage.getItem("theme-preference"))).toBe("dark");

	// ACT - NAVIGATE TO THE FRENCH PAGE
	await page.goto("/fr/");

	// ASSERT - KEEP THE SELECTED THEME ACROSS LOCALES
	await expect(selected).toHaveAttribute("data-theme-preference", "dark");
	await expect(page.locator("meta[data-theme-color]")).toHaveAttribute("content", "#000000");
});

// TEST FOR THEME CHANGES WITHOUT STORAGE ACCESS
test("allows a session-only theme and a return to the system setting when storage is blocked", async ({ page }) => {
	// ARRANGE - BLOCK STORAGE AND LOAD A LIGHT SYSTEM THEME
	await page.addInitScript(() => {
		Object.defineProperty(window, "localStorage", { get() { throw new DOMException("Storage blocked", "SecurityError") } });
	});

	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("/en/");

	const root = page.locator("html");
	const dark = page.getByRole("button", { name: "Dark" });

	// ACT - SELECT DARK MODE FOR THIS SESSION
	await dark.click();

	// ASSERT - APPLY THE SESSION OVERRIDE
	await expect(root).toHaveAttribute("data-theme", "dark");
	await expect(dark).toHaveAttribute("aria-pressed", "true");

	// ACT - SELECT THE SYSTEM COLOR AGAIN
	await page.getByRole("button", { name: "Light" }).click();

	// ASSERT - CLEAR THE EXPLICIT THEME
	await expect(root).not.toHaveAttribute("data-theme");
	await expect(root).toHaveAttribute("data-theme-preference", "system");

	// ACT - CHANGE THE SYSTEM TO DARK MODE
	await page.emulateMedia({ colorScheme: "dark" });

	// ASSERT - UPDATE THE PRESSED THEME BUTTON
	await expect(dark).toHaveAttribute("aria-pressed", "true");
});

// TEST FOR THEME PERSISTENCE AND RESPONSIVE HEADER STATES
test("persists the theme and applies desktop and mobile header states", async ({ page }) => {
	// ARRANGE - START WITH A LIGHT ENGLISH PAGE
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("/en/");

	// ACT - CHOOSE DARK MODE
	await page.getByRole("button", { name: "Dark" }).click();

	// ASSERT - APPLY THE DARK THEME
	await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

	// ACT - RELOAD THE PAGE
	await page.reload();

	// ASSERT - RETAIN THE DARK THEME
	await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

	// ACT - SCROLL PAST THE DESKTOP HEADER
	await page.evaluate(() => window.scrollTo(0, 200));

	// ASSERT - CHECK THE COLLAPSED DESKTOP STATE
	await expect(page.locator("[data-page-header]")).toHaveCSS("--scroll", "1");
	await expect(page.locator("[data-header-scroll-content]")).toHaveCSS("height", "0px");

	// ACT - SWITCH TO A MOBILE VIEWPORT AND SCROLL
	await page.setViewportSize({ width: 390, height: 844 });
	await page.evaluate(() => window.scrollTo(0, 200));

	// ASSERT - CHECK THE MOBILE HEADER HEIGHT
	await expect(page.locator("[data-header-scroll-content]")).toHaveCSS("height", "0px");
});
