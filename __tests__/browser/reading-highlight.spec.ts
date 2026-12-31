import { expect, type Locator, type Page } from "@playwright/test";
import { closePage, openPage, test } from "./coverage";
import { revealBelowStickyHeader } from "./helpers";

const active = ".reading";
const lightSurface = "rgb(37, 37, 37)";
const darkSurface = "rgb(216, 216, 216)";

async function pauseClock(page: Page) {
	await page.clock.install({ time: 0 });
	await page.clock.pauseAt(1_000);
}

async function center(target: Locator) {
	await target.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
	await revealBelowStickyHeader(target);
	const box = await target.boundingBox();
	if (!box) throw new Error("Missing reading block");
	return { x: box.x, y: box.y + box.height / 2 };
}

test.describe("reading highlights", () => {
	test.use({ colorScheme: "light", reducedMotion: "reduce" });

	test("highlights section content independently of Skills and keeps headings neutral", async ({ page }) => {
		await page.addInitScript(() => {
			document.addEventListener("readystatechange", () => {
				document.querySelector("#skills-title")?.closest("section")?.remove();
			}, { once: true });
		});
		await page.goto("/fr/");
		await expect(page.locator("#skills-title")).toHaveCount(0);
		const profile = page.locator('[aria-labelledby="profile-title"]');
		await profile.locator("p").last().hover();
		await expect(page.locator(active)).toHaveCSS("background-color", lightSurface);
		await expect(page.locator(active).locator("p")).toHaveCount(await profile.locator("p").count());
		await page.locator("#profile-title").hover();
		await expect(page.locator(active)).toHaveCount(0);
	});

	test("highlights only the Proof Work summary from anywhere on its row", async ({ page }) => {
		await page.goto("/en/");
		const summary = page.getByText("Coding sessions in time-lapse.", { exact: true });
		const video = page.locator("[data-proof-work-player]");
		const counter = page.locator("[data-proof-work-counter]");
		await center(video);
		const counterColor = await counter.evaluate((element) => getComputedStyle(element).color);
		const section = await page.locator("[data-proof-work-carousel]").boundingBox();
		const text = await summary.boundingBox();
		if (!section || !text) throw new Error("Missing Proof Work summary");
		const right = section.x + section.width - 2;
		expect(right).toBeGreaterThan(text.x + text.width + 24);
		await page.mouse.move(right, text.y + text.height / 2);
		await expect(summary).toHaveCSS("background-color", lightSurface);
		await summary.hover();
		await expect(summary).toHaveCSS("background-color", lightSurface);
		await expect(page.locator("[data-proof-work-carousel] .readable")).toHaveCount(1);
		await expect(counter).toHaveCSS("color", counterColor);
		await video.hover();
		await expect(page.locator(active)).toHaveCount(0);
		await expect(video).toHaveJSProperty("controls", true);
		await page.locator('[data-proof-work-direction="next"]').click();
		await expect(counter).toHaveText("02/06");
		await page.locator("[data-popover-trigger]").hover();
		await expect(page.locator("#proof-work")).toBeVisible();
		await expect(page.locator(active)).toHaveCount(0);
	});

	test("waits for a continuous hover, covers the near margin and clears on exit", async ({ page }) => {
		await page.goto("/fr/");
		const row = page.locator("#languages-title + ul > li").first();
		const { x, y } = await center(row.locator("span").first());
		const before = await row.boundingBox();
		await pauseClock(page);
		await page.mouse.move(x - 20, y);
		await page.clock.runFor(99);
		await expect(page.locator(active)).toHaveCount(0);
		await page.mouse.move(x + 55, y);
		await page.clock.runFor(1);
		await expect(row).toHaveCSS("background-color", lightSurface);
		await page.mouse.move(x + 246, y);
		await expect(row.locator("svg").first()).toHaveCSS("fill", "rgb(255, 255, 255)");
		expect(await row.boundingBox()).toEqual(before);
		await page.mouse.move(x - 25, y);
		await expect(page.locator(active)).toHaveCount(0);
		await page.mouse.move(x, y);
		await page.clock.runFor(95);
		await page.mouse.move(0, y);
		await page.clock.runFor(150);
		await expect(page.locator(active)).toHaveCount(0);
	});

	test("keeps acronym timing independent and highlights the hovered row during selection", async ({ page }) => {
		await page.goto("/en/");
		const term = page.locator('abbr[aria-describedby="MCP"]');
		await center(term);
		await pauseClock(page);
		await term.hover();
		await page.clock.runFor(100);
		await expect(page.locator(active)).toHaveCSS("background-color", lightSurface);
		await page.clock.runFor(249);
		await expect(term.locator("#MCP")).toBeHidden();
		await page.clock.runFor(1);
		await expect(term.locator("#MCP")).toBeVisible();
		const label = page.locator("#skills-title + dl dt").first();
		await label.dblclick({ position: { x: 10, y: 10 } });
		await page.clock.runFor(300);
		const word = await page.evaluate(() => String(getSelection()).trim());
		expect(word).toBe("Programming");
		await term.hover();
		await page.clock.runFor(450);
		await expect(page.locator(active)).toHaveCount(1);
		await expect(page.locator(active)).toContainText("MCP");
		await expect(term.locator("#MCP")).toBeHidden();
		expect(await page.evaluate(() => String(getSelection()).trim())).toBe(word);
	});

	test("preserves a native drag selection across two highlighted blocks in both themes", async ({ page }) => {
		await page.goto("/fr/");
		const jobs = page.locator("#experience-title + ol article");
		const first = jobs.first();
		const second = jobs.nth(1);
		const start = await center(first.locator(":scope > p").nth(1));
		const end = await second.locator("strong").boundingBox();
		if (!end) throw new Error("Missing second experience");
		await page.mouse.move(start.x + 1, start.y);
		await expect(first).toHaveCSS("background-color", lightSurface);
		await page.mouse.down();
		await page.mouse.move(start.x + 120, start.y, { steps: 5 });
		await expect(first).toHaveClass(/\breading\b/);
		await page.mouse.move(end.x + end.width, end.y + 8, { steps: 8 });
		await expect(second).toHaveClass(/\breading\b/);
		await page.mouse.up();
		const selected = () => page.evaluate(() => String(getSelection()));
		const text = await selected();
		expect(text).toContain("MUUM");
		await expect(page.locator(active)).toHaveCount(1);
		await page.mouse.move(2, start.y);
		await expect(page.locator(active)).toHaveCount(0);
		await page.emulateMedia({ colorScheme: "dark" });
		await page.mouse.move(start.x + 1, start.y);
		await expect(first).toHaveCSS("background-color", darkSurface);
		expect(await selected()).toBe(text);
	});

	test("extends narrow project link targets without covering adjacent text or dividers", async ({ page, browserName }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto("/fr/");
		const projects = page.locator("#side-projects-title + ul article");
		await center(projects.first());
		for (const link of await projects.locator("a").all()) {
			await link.evaluate((element) => element.scrollIntoView({ block: "center" }));
			const hit = await link.evaluate((element) => {
				const box = element.getBoundingClientRect();
				const y = box.top + box.height / 2;
				const owns = (x: number, y: number) => element.contains(document.elementFromPoint(x, y));
				const icon = (element.querySelector("svg") as SVGElement).getBoundingClientRect();
				return {
					inside: [box.left + 2, box.right - 2].every((x) => [-15, 0, 15].every((dy) => owns(x, y + dy))),
					icon: owns(icon.x + icon.width / 2, icon.y + icon.height / 2),
					clear: [box.left - 4, box.right + 4].every((x) => !document.elementFromPoint(x, y)?.closest("a")),
					outside: [-19, 19].every((dy) => !owns(box.left + 2, y + dy)),
				};
			});
			expect(hit).toEqual({ inside: true, icon: true, clear: true, outside: true });
		}
		const first = projects.first().locator("a").first();
		await first.focus();
		const second = projects.first().locator("a").last();
		if (browserName === "webkit") await second.focus();
		else await page.keyboard.press("Tab");
		await expect(second).toBeFocused();
		await expect(second).toHaveCSS("outline-style", "solid");
	});

	test("keeps project columns independent and leaves links focusable", async ({ page }) => {
		await page.goto("/de/");
		const projects = page.locator("#side-projects-title + ul article");
		await center(projects.first());
		for (const project of await projects.all()) {
			await project.hover();
			await expect(page.locator(active)).toHaveCount(1);
			await expect(project).toHaveCSS("background-color", lightSurface);
			const link = project.locator("a").first();
			await link.focus();
			await expect(link).toBeFocused();
			await expect(link).toHaveAttribute("target", "_blank");
		}
		await page.emulateMedia({ colorScheme: "dark" });
		await expect(projects.last()).toHaveCSS("background-color", darkSurface);
		await expect(projects.last().locator("time")).toHaveCSS("color", "rgb(0, 0, 0)");
		await page.emulateMedia({ forcedColors: "active" });
		await expect(projects.last()).not.toHaveCSS("background-color", darkSurface);
	});

	test("waits for new movement after scrolling and excludes the experience divider", async ({ page }) => {
		await page.goto("/fr/");
		const jobs = page.locator("#experience-title + ol article");
		const { x, y } = await center(jobs.first());
		await page.mouse.move(x + 45, y);
		await expect(jobs.first()).toHaveCSS("background-color", lightSurface);
		await pauseClock(page);
		const initialScroll = await page.evaluate(() => scrollY);
		await page.mouse.wheel(0, 80);
		await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(initialScroll);
		await expect(page.locator(active)).toHaveCount(0);
		await page.clock.runFor(250);
		await expect(page.locator(active)).toHaveCount(0);
		await page.clock.resume();
		await page.mouse.move(x + 46, y - 10);
		await expect(page.locator(active)).toHaveCount(1);
		await page.keyboard.press("PageDown");
		await expect(page.locator(active)).toHaveCount(0);
		const personal = page.locator("#experience-title ~ ol").last().locator("article").first();
		await center(personal);
		await personal.hover();
		await expect(personal).toHaveCSS("background-color", lightSurface);
		await page.locator("#experience-title ~ h3").hover();
		await expect(page.locator(active)).toHaveCount(0);
	});

	test("replaces and expires taps without retaining a touch hover", async ({ browser }) => {
		const context = await browser.newContext({ hasTouch: true, viewport: { width: 375, height: 844 } });
		const page = await openPage(context);
		await page.goto("/en/");
		const rows = page.locator("#languages-title + ul > li");
		const { x, y } = await center(rows.first());
		await pauseClock(page);
		await rows.first().tap();
		await expect(rows.first()).toHaveClass(/\breading\b/);
		await rows.last().tap();
		await expect(page.locator(active)).toHaveCount(1);
		await page.clock.runFor(1299);
		await expect(rows.last()).toHaveClass(/\breading\b/);
		await page.clock.runFor(1);
		await expect(page.locator(active)).toHaveCount(0);
		await rows.first().tap();
		await page.locator("#languages-title").tap();
		await expect(page.locator(active)).toHaveCount(0);
		const touch = { pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x + 32, clientY: y };
		const first = rows.first();
		await first.dispatchEvent("pointerdown", touch);
		await first.dispatchEvent("pointermove", { ...touch, clientY: y + 30 });
		await first.dispatchEvent("pointerup", touch);
		await expect(page.locator(active)).toHaveCount(0);
		await first.dispatchEvent("pointerdown", touch);
		await page.clock.runFor(400);
		await first.dispatchEvent("pointerup", touch);
		await expect(page.locator(active)).toHaveCount(0);
		await closePage(page);
	});
});
