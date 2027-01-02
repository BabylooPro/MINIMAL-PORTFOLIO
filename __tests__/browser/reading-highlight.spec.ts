import { expect, type Locator } from "@playwright/test";
import { closePage, openPage, test } from "./coverage";
import { pauseClock, revealBelowStickyHeader } from "./helpers";

const active = ".reading";
const lightSurface = "rgb(37, 37, 37)";
const darkSurface = "rgb(216, 216, 216)";

async function center(target: Locator) {
	await target.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
	await revealBelowStickyHeader(target);

	const box = await target.boundingBox();
	if (!box) throw new Error("Missing reading block");

	return { x: box.x, y: box.y + box.height / 2 };
}

// INTEGRATION TESTS FOR READING HIGHLIGHTS ACROSS INPUT METHODS
test.describe("reading highlights", () => {
	test.use({ colorScheme: "light", reducedMotion: "reduce" });

	// TEST FOR PROFILE HIGHLIGHTING WITHOUT A SKILLS SECTION
	test("highlights section content independently of Skills and keeps headings neutral", async ({ page }) => {
		// ARRANGE - REMOVE SKILLS BEFORE LOADING THE FRENCH PAGE
		await page.addInitScript(() => {
			document.addEventListener("readystatechange", () => {
				document.querySelector("#skills-title")?.closest("section")?.remove();
			}, { once: true });
		});
		await page.goto("/fr/");

		// ASSERT - CONFIRM THE SKILLS HEADING IS ABSENT
		await expect(page.locator("#skills-title")).toHaveCount(0);

		// ACT - HOVER OVER THE PROFILE TEXT
		const profile = page.locator('[aria-labelledby="profile-title"]');
		await profile.locator("p").last().hover();

		// ASSERT - HIGHLIGHT THE PROFILE CONTENT
		await expect(page.locator(active)).toHaveCSS("background-color", lightSurface);
		await expect(page.locator(active).locator("p")).toHaveCount(await profile.locator("p").count());

		// ACT - MOVE TO THE SECTION HEADING
		await page.locator("#profile-title").hover();

		// ASSERT - CLEAR THE HIGHLIGHT
		await expect(page.locator(active)).toHaveCount(0);
	});

	// TEST FOR PROOF WORK HIGHLIGHTS LIMITED TO THE SUMMARY ROW
	test("highlights only the Proof Work summary from anywhere on its row", async ({ page }) => {
		// ARRANGE - CENTER THE PLAYER AND MEASURE THE SUMMARY ROW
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

		// ASSERT - LOCATE EMPTY SPACE BEYOND THE TEXT
		expect(right).toBeGreaterThan(text.x + text.width + 24);

		// ACT - HOVER OVER THE FAR EDGE OF THE ROW
		await page.mouse.move(right, text.y + text.height / 2);

		// ASSERT - HIGHLIGHT THE SUMMARY
		await expect(summary).toHaveCSS("background-color", lightSurface);

		// ACT - HOVER DIRECTLY OVER THE TEXT
		await summary.hover();

		// ASSERT - PRESERVE THE COUNTER AND PLAYER STYLES
		await expect(summary).toHaveCSS("background-color", lightSurface);
		await expect(page.locator("[data-proof-work-carousel] .readable")).toHaveCount(1);
		await expect(counter).toHaveCSS("color", counterColor);

		// ACT - MOVE TO THE VIDEO
		await video.hover();

		// ASSERT - CLEAR THE READING HIGHLIGHT
		await expect(page.locator(active)).toHaveCount(0);
		await expect(video).toHaveJSProperty("controls", true);

		// ACT - SELECT THE NEXT CLIP
		await page.locator('[data-proof-work-direction="next"]').click();

		// ASSERT - UPDATE THE COUNTER
		await expect(counter).toHaveText("02/06");

		// ACT - HOVER OVER THE INFORMATION TRIGGER
		await page.locator("[data-popover-trigger]").hover();

		// ASSERT - OPEN THE PANEL INDEPENDENTLY OF THE HIGHLIGHT
		await expect(page.locator("#proof-work")).toBeVisible();
		await expect(page.locator(active)).toHaveCount(0);
	});

	// TEST FOR CONTINUOUS HOVER TIMING AND MARGIN BOUNDARIES
	test("waits for a continuous hover, covers the near margin and clears on exit", async ({ page }) => {
		// ARRANGE - CENTER A LANGUAGE ROW AND FREEZE THE CLOCK
		await page.goto("/fr/");

		const row = page.locator("#languages-title + ul > li").first();
		const { x, y } = await center(row.locator("span").first());
		const before = await row.boundingBox();

		await pauseClock(page);

		// ACT - HOVER IN THE NEAR MARGIN FOR 99 MILLISECONDS
		await page.mouse.move(x - 20, y);
		await page.clock.runFor(99);

		// ASSERT - KEEP THE ROW NEUTRAL
		await expect(page.locator(active)).toHaveCount(0);

		// ACT - MOVE WITHIN THE ROW AND REACH THE DELAY
		await page.mouse.move(x + 55, y);
		await page.clock.runFor(1);

		// ASSERT - APPLY THE HIGHLIGHT
		await expect(row).toHaveCSS("background-color", lightSurface);

		// ACT - MOVE ACROSS THE HIGHLIGHTED ROW
		await page.mouse.move(x + 246, y);

		// ASSERT - CHECK ICON COLOR AND UNCHANGED GEOMETRY
		await expect(row.locator("svg").first()).toHaveCSS("fill", "rgb(255, 255, 255)");
		expect(await row.boundingBox()).toEqual(before);

		// ACT - LEAVE THE MARGIN
		await page.mouse.move(x - 25, y);

		// ASSERT - CLEAR THE HIGHLIGHT
		await expect(page.locator(active)).toHaveCount(0);

		// ACT - LEAVE BEFORE THE HOVER TIMER EXPIRES
		await page.mouse.move(x, y);
		await page.clock.runFor(95);
		await page.mouse.move(0, y);
		await page.clock.runFor(150);

		// ASSERT - CANCEL THE PENDING HIGHLIGHT
		await expect(page.locator(active)).toHaveCount(0);
	});

	// TEST FOR INDEPENDENT ROW AND ACRONYM DELAYS DURING SELECTION
	test("keeps acronym timing independent and highlights the hovered row during selection", async ({ page }) => {
		// ARRANGE - CENTER THE ACRONYM AND PAUSE THE CLOCK
		await page.goto("/en/");

		const term = page.locator('abbr[aria-describedby="MCP"]');
		await center(term);

		await pauseClock(page);

		// ACT - HOVER UNTIL THE READING DELAY EXPIRES
		await term.hover();
		await page.clock.runFor(100);

		// ASSERT - HIGHLIGHT THE ROW FIRST
		await expect(page.locator(active)).toHaveCSS("background-color", lightSurface);

		// ACT - STOP JUST BEFORE THE ACRONYM DELAY
		await page.clock.runFor(249);

		// ASSERT - KEEP THE DEFINITION HIDDEN
		await expect(term.locator("#MCP")).toBeHidden();

		// ACT - COMPLETE THE DELAY
		await page.clock.runFor(1);

		// ASSERT - REVEAL THE DEFINITION
		await expect(term.locator("#MCP")).toBeVisible();

		// ACT - DOUBLE-CLICK THE FIRST SKILL LABEL
		const label = page.locator("#skills-title + dl dt").first();
		await label.dblclick({ position: { x: 10, y: 10 } });
		await page.clock.runFor(300);

		// ASSERT - CONFIRM THE SELECTED WORD
		const word = await page.evaluate(() => String(getSelection()).trim());
		expect(word).toBe("Programming");

		// ACT - HOVER OVER THE ACRONYM WITH AN ACTIVE SELECTION
		await term.hover();
		await page.clock.runFor(450);

		// ASSERT - HIGHLIGHT ONE ROW WITHOUT DISTURBING THE SELECTION
		await expect(page.locator(active)).toHaveCount(1);
		await expect(page.locator(active)).toContainText("MCP");
		await expect(term.locator("#MCP")).toBeHidden();
		expect(await page.evaluate(() => String(getSelection()).trim())).toBe(word);
	});

	// TEST FOR DRAG SELECTION ACROSS HIGHLIGHTED EXPERIENCE ENTRIES
	test("preserves a native drag selection across two highlighted blocks in both themes", async ({ page }) => {
		// ARRANGE - LOCATE DRAG ENDPOINTS IN TWO EXPERIENCE ENTRIES
		await page.goto("/fr/");

		const jobs = page.locator("#experience-title + ol article");
		const first = jobs.first();
		const second = jobs.nth(1);
		const start = await center(first.locator(":scope > p").nth(1));
		const end = await second.locator("strong").boundingBox();
		if (!end) throw new Error("Missing second experience");

		// ACT - HOVER OVER THE FIRST ENTRY
		await page.mouse.move(start.x + 1, start.y);

		// ASSERT - APPLY THE LIGHT THEME HIGHLIGHT
		await expect(first).toHaveCSS("background-color", lightSurface);

		// ACT - BEGIN SELECTING THE FIRST ENTRY
		await page.mouse.down();
		await page.mouse.move(start.x + 120, start.y, { steps: 5 });

		// ASSERT - KEEP IT HIGHLIGHTED DURING THE DRAG
		await expect(first).toHaveClass(/\breading\b/);

		// ACT - EXTEND THE DRAG TO THE SECOND ENTRY
		await page.mouse.move(end.x + end.width, end.y + 8, { steps: 8 });

		// ASSERT - TRANSFER THE HIGHLIGHT
		await expect(second).toHaveClass(/\breading\b/);

		// ACT - RELEASE THE POINTER
		await page.mouse.up();

		// ASSERT - VERIFY THE SELECTED TEXT SPANS BOTH ENTRIES
		const selected = () => page.evaluate(() => String(getSelection()));
		const text = await selected();

		expect(text).toContain("MUUM");
		await expect(page.locator(active)).toHaveCount(1);

		// ACT - LEAVE THE ENTRIES
		await page.mouse.move(2, start.y);

		// ASSERT - CLEAR ALL HIGHLIGHTS
		await expect(page.locator(active)).toHaveCount(0);

		// ACT - SWITCH TO DARK MODE AND HOVER AGAIN
		await page.emulateMedia({ colorScheme: "dark" });
		await page.mouse.move(start.x + 1, start.y);

		// ASSERT - APPLY THE DARK THEME WITHOUT CHANGING THE SELECTION
		await expect(first).toHaveCSS("background-color", darkSurface);
		expect(await selected()).toBe(text);
	});

	// TEST FOR NARROW PROJECT LINK HIT AREAS AND FOCUS ORDER
	test("extends narrow project link targets without covering adjacent text or dividers", async ({ page, browserName }) => {
		// ARRANGE - CENTER THE MOBILE PROJECT LIST
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto("/fr/");

		const projects = page.locator("#side-projects-title + ul article");
		await center(projects.first());

		for (const link of await projects.locator("a").all()) {
			// ACT - SCROLL TO EACH LINK AND PROBE ITS BOUNDARIES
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

			// ASSERT - INCLUDE THE ICON BUT EXCLUDE ADJACENT TEXT AND DIVIDERS
			expect(hit).toEqual({ inside: true, icon: true, clear: true, outside: true });
		}

		// ARRANGE - FOCUS THE FIRST PROJECT LINK
		const first = projects.first().locator("a").first();
		await first.focus();

		const second = projects.first().locator("a").last();

		// ACT - ADVANCE FOCUS TO THE NEXT LINK
		if (browserName === "webkit") await second.focus();
		else await page.keyboard.press("Tab");

		// ASSERT - CONFIRM THE SECOND LINK RECEIVES FOCUS
		await expect(second).toBeFocused();
		await expect(second).toHaveCSS("outline-style", "solid");
	});

	// TEST FOR INDEPENDENT PROJECT COLUMNS AND FOCUSABLE LINKS
	test("keeps project columns independent and leaves links focusable", async ({ page }) => {
		// ARRANGE - LOCATE THE GERMAN PROJECT COLUMNS
		await page.goto("/de/");

		const projects = page.locator("#side-projects-title + ul article");
		await center(projects.first());

		for (const project of await projects.all()) {
			// ACT - HOVER OVER A PROJECT
			await project.hover();

			// ASSERT - HIGHLIGHT ONLY THAT COLUMN
			await expect(page.locator(active)).toHaveCount(1);
			await expect(project).toHaveCSS("background-color", lightSurface);

			// ACT - FOCUS ITS FIRST LINK
			const link = project.locator("a").first();
			await link.focus();

			// ASSERT - KEEP THE LINK FOCUSABLE
			await expect(link).toBeFocused();
			await expect(link).toHaveAttribute("target", "_blank");
		}

		// ACT - SWITCH TO DARK MODE
		await page.emulateMedia({ colorScheme: "dark" });

		// ASSERT - UPDATE THE ACTIVE SURFACE COLOR
		await expect(projects.last()).toHaveCSS("background-color", darkSurface);
		await expect(projects.last().locator("time")).toHaveCSS("color", "rgb(0, 0, 0)");

		// ACT - ENABLE FORCED COLORS
		await page.emulateMedia({ forcedColors: "active" });

		// ASSERT - REMOVE THE CUSTOM HIGHLIGHT
		await expect(projects.last()).not.toHaveCSS("background-color", darkSurface);
	});

	// TEST FOR HIGHLIGHT RECOVERY AFTER SCROLLING AND DIVIDER EXCLUSION
	test("waits for new movement after scrolling and excludes the experience divider", async ({ page }) => {
		// ARRANGE - CENTER THE FIRST EXPERIENCE ENTRY
		await page.goto("/fr/");

		const jobs = page.locator("#experience-title + ol article");
		const { x, y } = await center(jobs.first());

		// ACT - HOVER OVER THE ENTRY
		await page.mouse.move(x + 45, y);

		// ASSERT - SHOW THE READING HIGHLIGHT
		await expect(jobs.first()).toHaveCSS("background-color", lightSurface);

		// ARRANGE - RECORD THE STARTING SCROLL POSITION WITH A PAUSED CLOCK
		await pauseClock(page);

		const initialScroll = await page.evaluate(() => scrollY);

		// ACT - SCROLL WITH THE WHEEL
		await page.mouse.wheel(0, 80);

		// ASSERT - CHECK THE PAGE MOVED AND THE HIGHLIGHT CLEARED
		await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(initialScroll);
		await expect(page.locator(active)).toHaveCount(0);

		// ACT - WAIT WITHOUT MOVING THE POINTER
		await page.clock.runFor(250);

		// ASSERT - KEEP THE HIGHLIGHT INACTIVE
		await expect(page.locator(active)).toHaveCount(0);

		// ACT - RESUME THE CLOCK AND MOVE THE POINTER
		await page.clock.resume();
		await page.mouse.move(x + 46, y - 10);

		// ASSERT - RESTORE A SINGLE HIGHLIGHT
		await expect(page.locator(active)).toHaveCount(1);

		// ACT - SCROLL BY KEYBOARD
		await page.keyboard.press("PageDown");

		// ASSERT - CLEAR THE HIGHLIGHT AGAIN
		await expect(page.locator(active)).toHaveCount(0);

		// ACT - HOVER OVER A PERSONAL PROJECT
		const personal = page.locator("#experience-title ~ ol").last().locator("article").first();
		await center(personal);
		await personal.hover();

		// ASSERT - HIGHLIGHT ITS CONTENT
		await expect(personal).toHaveCSS("background-color", lightSurface);

		// ACT - MOVE TO THE EXPERIENCE DIVIDER
		await page.locator("#experience-title ~ h3").hover();

		// ASSERT - KEEP THE DIVIDER NEUTRAL
		await expect(page.locator(active)).toHaveCount(0);
	});

	// TEST FOR TOUCH HIGHLIGHT REPLACEMENT AND EXPIRY
	test("replaces and expires taps without retaining a touch hover", async ({ browser }) => {
		// ARRANGE - OPEN A TOUCH PAGE AND FREEZE THE LANGUAGE ROW TIMER
		const context = await browser.newContext({ hasTouch: true, viewport: { width: 375, height: 844 } });
		const page = await openPage(context);

		await page.goto("/en/");

		const rows = page.locator("#languages-title + ul > li");
		const { x, y } = await center(rows.first());

		await pauseClock(page);

		// ACT - TAP THE FIRST ROW
		await rows.first().tap();

		// ASSERT - HIGHLIGHT THAT ROW
		await expect(rows.first()).toHaveClass(/\breading\b/);

		// ACT - TAP THE LAST ROW
		await rows.last().tap();

		// ASSERT - KEEP ONLY ONE ACTIVE HIGHLIGHT
		await expect(page.locator(active)).toHaveCount(1);

		// ACT - ADVANCE TO JUST BEFORE EXPIRY
		await page.clock.runFor(1299);

		// ASSERT - KEEP THE LAST ROW HIGHLIGHTED
		await expect(rows.last()).toHaveClass(/\breading\b/);

		// ACT - REACH THE TIMEOUT
		await page.clock.runFor(1);

		// ASSERT - REMOVE THE TOUCH HIGHLIGHT
		await expect(page.locator(active)).toHaveCount(0);

		// ACT - TAP A ROW FOLLOWED BY ITS HEADING
		await rows.first().tap();
		await page.locator("#languages-title").tap();

		// ASSERT - CLEAR THE ACTIVE ROW
		await expect(page.locator(active)).toHaveCount(0);

		// ARRANGE - DEFINE A PRIMARY TOUCH ON THE FIRST ROW
		const touch = { pointerId: 7, pointerType: "touch", isPrimary: true, clientX: x + 32, clientY: y };
		const first = rows.first();

		// ACT - DRAG BEFORE RELEASING THE TOUCH
		await first.dispatchEvent("pointerdown", touch);
		await first.dispatchEvent("pointermove", { ...touch, clientY: y + 30 });
		await first.dispatchEvent("pointerup", touch);

		// ASSERT - IGNORE THE DRAG AS A TAP
		await expect(page.locator(active)).toHaveCount(0);

		// ACT - HOLD THE TOUCH BEFORE RELEASE
		await first.dispatchEvent("pointerdown", touch);
		await page.clock.runFor(400);
		await first.dispatchEvent("pointerup", touch);

		// ASSERT - IGNORE THE LONG PRESS
		await expect(page.locator(active)).toHaveCount(0);
		await closePage(page);
	});
});
