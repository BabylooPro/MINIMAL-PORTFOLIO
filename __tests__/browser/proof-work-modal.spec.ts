import { expect, type Page } from "@playwright/test";
import { test } from "./coverage";

test.use({
	hasTouch: true,
	launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] },
	viewport: { width: 390, height: 844 },
});

async function layout(page: Page) {
	return page.evaluate(async () => {
		for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);

		const targets = document.querySelectorAll("body, header, #role, main h2, [data-popover-trigger], video, .reel img, main section, footer");

		const boxes = Array.from(targets, (element) => {
			const { x, y, width, height } = element.getBoundingClientRect();
			return [x, y, width, height];
		});

		return { boxes, scrollY, height: document.documentElement.scrollHeight };
	});
}

// TEST FOR MODAL FOCUS AND PLAYBACK WITH EXTRA BODY SIBLINGS
test("keeps Proof Work playback and the compact layout stable with extra siblings around body", async ({ page, browserName }) => {
	// ARRANGE - LOAD THE MOBILE PORTFOLIO
	await page.goto("/fr/");

	// ACT - INSERT SIBLINGS AROUND THE BODY AND SCROLL
	await page.evaluate(() => {
		document.body.before(document.createElement("extension-host"));
		document.body.after(document.createElement("div"));
		scrollTo(0, 200);
	});

	// ASSERT - CONFIRM THE COMPACT HEADER AND ACTIVE PLAYBACK
	await expect(page.locator("[data-page-header]")).toHaveCSS("--scroll", "1");
	if (browserName === "chromium") expect(await page.evaluate(() => document.documentElement.clientWidth)).toBeLessThan(390);

	const video = page.locator("video");
	const time = () => video.evaluate((player) => (player as HTMLVideoElement).currentTime);

	await expect.poll(time).toBeGreaterThan(0);

	// ARRANGE - RECORD LAYOUT AND PLAYBACK TIME BEFORE OPENING
	const trigger = page.locator("[data-popover-trigger]");
	const dialog = page.locator("dialog:modal");
	const initial = await layout(page);
	const start = await time();

	// ACT - TAP THE DIALOG TRIGGER
	await trigger.tap();

	// ASSERT - FOCUS THE CLOSE BUTTON WITHOUT SHIFTING THE PAGE
	await expect(dialog.getByRole("button")).toBeFocused();
	expect(await layout(page)).toEqual(initial);

	// ACT - TAB FORWARD
	await page.keyboard.press("Tab");

	// ASSERT - FOCUS THE DIALOG LINK
	await expect(dialog.getByRole("link")).toBeFocused();

	// ACT - TAB BACKWARD
	await page.keyboard.press("Shift+Tab");

	// ASSERT - RETURN FOCUS TO THE CLOSE BUTTON
	await expect(dialog.getByRole("button")).toBeFocused();

	// ACT - DISMISS WITH ESCAPE
	await page.keyboard.press("Escape");

	// ASSERT - RESTORE THE TRIGGER AND PAGE GEOMETRY
	await expect(trigger).toBeFocused();
	expect(await layout(page)).toEqual(initial);

	// ACT - REOPEN BY KEYBOARD AND TAP THE CLOSE BUTTON
	await page.keyboard.press("Enter");
	await dialog.getByRole("button").tap();

	// ASSERT - PRESERVE LAYOUT, FOCUS, PLAYBACK AND CLIP SELECTION
	await expect(trigger).toBeFocused();
	expect(await layout(page)).toEqual(initial);
	await expect(video).toHaveJSProperty("paused", false);
	expect(await time()).toBeGreaterThan(start);
	await expect(page.locator("[data-proof-work-counter]")).toHaveText("01/06");
});

for (const width of [320, 390])
	// TEST FOR MODAL LAYOUT AROUND THE SCROLLBAR THRESHOLD
	test(`keeps Proof Work stable on both sides of the scroll threshold at ${width}px`, async ({ page }) => {
		// ARRANGE - MEASURE THE MOBILE DOCUMENT AT THE SELECTED WIDTH
		await page.setViewportSize({ width, height: 844 });
		await page.goto("/de/");

		const { height } = await layout(page);

		for (const offset of [-16, -1, 0, 1, 300]) {
			// ARRANGE - SET A HEIGHT NEAR THE SCROLLBAR THRESHOLD AND RECORD LAYOUT
			await page.setViewportSize({ width, height: height + offset });

			const initial = await layout(page);

			// ACT - OPEN THE MODAL
			await page.locator("[data-popover-trigger]").tap();

			// ASSERT - KEEP THE VISIBLE PAGE IN PLACE
			await expect(page.locator("dialog:modal")).toBeVisible();
			expect(await layout(page)).toEqual(initial);

			// ACT - CLOSE WITH ESCAPE
			await page.keyboard.press("Escape");

			// ASSERT - RECOVER THE ORIGINAL LAYOUT
			expect(await layout(page)).toEqual(initial);
		}

		// ASSERT - VERIFY THE FINAL DOCUMENT WIDTH
		expect(await page.evaluate(() => document.documentElement.clientWidth)).toBe(width);
	});

// TEST FOR ROLE SELECTION THROUGH A MODAL ORIENTATION CHANGE
test("releases the Proof Work width and preserves the selected role when orientation changes", async ({ page }) => {
	// ARRANGE - OPEN THE MOBILE PAGE AND LOCATE THE DIALOG TRIGGER
	await page.goto("/en/");

	const trigger = page.locator("[data-popover-trigger]");

	// ACT - SELECT THE VISIBLE ROLE
	await page.locator("#role [data-role]:not([hidden])").dblclick({ position: { x: 5, y: 10 } });

	// ASSERT - CONFIRM THE SELECTED TEXT IS NONEMPTY
	const selection = () => page.evaluate(() => getSelection()?.toString());
	const selected = await selection();

	expect(selected?.trim()).toBeTruthy();

	// ACT - OPEN THE DIALOG
	await trigger.click();

	// ASSERT - REQUIRE A VISIBLE MODAL
	await expect(page.locator("dialog:modal")).toBeVisible();

	// ACT - ROTATE TO LANDSCAPE
	await page.setViewportSize({ width: 844, height: 390 });

	// ASSERT - RELEASE THE MODAL WIDTH AND PRESERVE THE SELECTION
	await expect(page.locator("dialog")).toBeHidden();
	await expect(trigger).toBeFocused();
	expect(await selection()).toBe(selected);
	expect(await page.evaluate(() => document.body.getBoundingClientRect().width === document.documentElement.clientWidth)).toBe(true);
});
