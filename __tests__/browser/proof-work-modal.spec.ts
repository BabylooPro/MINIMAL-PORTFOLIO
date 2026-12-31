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

test("keeps Proof Work playback and the compact layout stable with extra siblings around body", async ({ page, browserName }) => {
	await page.goto("/fr/");
	await page.evaluate(() => {
		document.body.before(document.createElement("extension-host"));
		document.body.after(document.createElement("div"));
		scrollTo(0, 200);
	});
	await expect(page.locator("[data-page-header]")).toHaveCSS("--scroll", "1");
	if (browserName === "chromium") expect(await page.evaluate(() => document.documentElement.clientWidth)).toBeLessThan(390);
	const video = page.locator("video");
	const time = () => video.evaluate((player) => (player as HTMLVideoElement).currentTime);
	await expect.poll(time).toBeGreaterThan(0);
	const trigger = page.locator("[data-popover-trigger]");
	const dialog = page.locator("dialog:modal");
	const initial = await layout(page);
	const start = await time();
	await trigger.tap();
	await expect(dialog.getByRole("button")).toBeFocused();
	expect(await layout(page)).toEqual(initial);
	await page.keyboard.press("Tab");
	await expect(dialog.getByRole("link")).toBeFocused();
	await page.keyboard.press("Shift+Tab");
	await expect(dialog.getByRole("button")).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(trigger).toBeFocused();
	expect(await layout(page)).toEqual(initial);
	await page.keyboard.press("Enter");
	await dialog.getByRole("button").tap();
	await expect(trigger).toBeFocused();
	expect(await layout(page)).toEqual(initial);
	await expect(video).toHaveJSProperty("paused", false);
	expect(await time()).toBeGreaterThan(start);
	await expect(page.locator("[data-proof-work-counter]")).toHaveText("01/06");
});

for (const width of [320, 390]) {
	test(`keeps Proof Work stable on both sides of the scroll threshold at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 844 });
		await page.goto("/de/");
		const { height } = await layout(page);
		for (const offset of [-16, -1, 0, 1, 300]) {
			await page.setViewportSize({ width, height: height + offset });
			const initial = await layout(page);
			await page.locator("[data-popover-trigger]").tap();
			await expect(page.locator("dialog:modal")).toBeVisible();
			expect(await layout(page)).toEqual(initial);
			await page.keyboard.press("Escape");
			expect(await layout(page)).toEqual(initial);
		}
		expect(await page.evaluate(() => document.documentElement.clientWidth)).toBe(width);
	});
}

test("releases the Proof Work width and preserves the selected role when orientation changes", async ({ page }) => {
	await page.goto("/en/");
	const trigger = page.locator("[data-popover-trigger]");
	await page.locator("#role [data-role]:not([hidden])").dblclick({ position: { x: 5, y: 10 } });
	const selection = () => page.evaluate(() => getSelection()?.toString());
	const selected = await selection();
	expect(selected?.trim()).toBeTruthy();
	await trigger.click();
	await expect(page.locator("dialog:modal")).toBeVisible();
	await page.setViewportSize({ width: 844, height: 390 });
	await expect(page.locator("dialog")).toBeHidden();
	await expect(trigger).toBeFocused();
	expect(await selection()).toBe(selected);
	expect(await page.evaluate(() => document.body.getBoundingClientRect().width === document.documentElement.clientWidth)).toBe(true);
});
