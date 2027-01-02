import { expect } from "@playwright/test";
import { closePage, openPage, test } from "./coverage";
import { pauseClock, revealBelowStickyHeader } from "./helpers";

const acronyms = [
	"SQL", "HTML", "CSS", "MCP", "STT", "TTS", "CI/CD", "AWS", "GCP", "FTP", "SSH", "VPS", "MVC", "MVVM", "TDD", "BDD",
];

// TEST FOR STANDALONE ACRONYMS IN STATIC MARKUP
test("limits inline expansion to complete standalone skill labels in the initial HTML", async ({ browser }) => {
	// ARRANGE - DISABLE JAVASCRIPT FOR THE INITIAL HTML CHECK
	const page = await browser.newPage({ javaScriptEnabled: false });

	for (const locale of ["en", "fr", "de"] as const) {
		// ACT - OPEN EACH LOCALIZED PAGE
		await page.goto(`/${locale}/`);

		// ASSERT - CHECK GROUP COUNTS, LABELS AND HIDDEN DEFINITIONS
		const skills = page.locator("#skills-title + dl");
		await expect(skills.locator("dt")).toHaveCount(12);
		await expect(skills.locator("li")).toHaveCount(60);
		await expect(skills.locator('details, [role="tooltip"], [title]')).toHaveCount(0);
		await expect(skills.locator("abbr > span:first-child")).toHaveText(acronyms);
		await expect(skills.locator("abbr[tabindex]")).toHaveCount(0);
		await expect(skills.locator('abbr > span[lang="en"][hidden="until-found"]')).toHaveCount(acronyms.length);
		await expect(skills.locator("#MCP")).toHaveText("Model Context Protocol");
		await expect(skills.locator("span.skill-term > [hidden='until-found']")).toHaveText([
			".NET Multi-platform App UI", "Status Quo Function",
			{ fr: "Méthode de gestion de projet", en: "Project management method", de: "Projektmanagementmethode" }[locale],
		]);
	}

	await page.close();
});

// TEST FOR SKILL EXPANSION IN THE DEVELOPMENT SERVER
test("keeps skill definitions hidden until hover in development", async ({ page }) => {
	// ARRANGE - PREPARE A LOCAL VITE SERVER
	const { createServer } = await import("vite");
	const server = await createServer({ server: { host: "127.0.0.1", port: 0 }, logLevel: "error" });

	try {
		// ACT - START THE SERVER AND LOAD THE ENGLISH PAGE
		await server.listen();
		await page.goto(`${server.resolvedUrls?.local[0]}en/`);

		// ASSERT - CHECK HIDDEN DEFINITIONS, ALIASES AND ROW LAYOUT
		const skills = page.locator("#skills-title + dl");
		await expect(skills.locator('abbr > span[hidden="until-found"]')).toHaveCount(acronyms.length + 2);
		await expect(skills.locator('abbr > span[lang="en"][hidden="until-found"]')).toHaveCount(acronyms.length);
		await expect(skills.locator('abbr > span[id$="-alias"]')).toHaveText(["Speech to Text", "Text to Speech"]);
		await expect(skills.locator("abbr")).toHaveText(acronyms, { useInnerText: true });
		await expect(skills.locator("ul").first()).toHaveCSS("letter-spacing", "normal");
		await expect.poll(() => skills.locator("li").evaluateAll((items) => items.filter((item) => {
			const column = item.closest("dd")?.getBoundingClientRect();
			const { left, right } = item.getBoundingClientRect();

			return !column || left < column.left - 1 || right > column.right + 1 ||
				getComputedStyle(item).fontSize !== "16px" || !(item instanceof HTMLElement) || Math.abs(item.offsetWidth - (right - left)) > 1;
		}).map((item) => item.textContent))).toEqual([]);

		// ARRANGE - REVEAL THE MCP TERM BELOW THE HEADER
		const term = skills.locator('abbr[aria-describedby="MCP"]');
		await revealBelowStickyHeader(term);

		// ACT - HOVER OVER THE ACRONYM
		await term.hover();

		// ASSERT - SHOW THE DEFINITION ALONGSIDE THE ACRONYM
		await expect(term.locator("#MCP")).toBeVisible();
		await expect(term.getByText("MCP", { exact: true })).toBeVisible();

		// ACT - MOVE THE POINTER AWAY
		await page.mouse.move(0, 0);

		// ASSERT - RESTORE THE SHORT LABEL
		await expect(term).toHaveText("MCP", { useInnerText: true });
	} finally {
		await server.close();
	}
});

// TEST FOR DELAYED ACRONYM EXPANSION WITHOUT ROW MOVEMENT
test("expands after 350 ms of hover and keeps the row in place", async ({ page }) => {
	// ARRANGE - RECORD THE SKILL GRID BOUNDS AND PAUSE THE HOVER CLOCK
	await page.goto("/fr/");

	const term = page.locator('abbr[aria-describedby="CI/CD"]');
	await revealBelowStickyHeader(term);

	const grid = page.locator("#skills-title + dl");
	const before = await grid.boundingBox();

	await pauseClock(page);

	// ACT - HOVER FOR 349 MILLISECONDS
	await term.hover();
	await page.clock.runFor(349);

	// ASSERT - KEEP THE ACRONYM COLLAPSED
	expect(await term.innerText()).toBe("CI/CD");

	// ACT - REACH THE EXPANSION DEADLINE
	await page.clock.runFor(1);

	// ASSERT - CHECK THE DEFINITION AND HEADING ALIGNMENT
	const definition = term.locator("[lang]");
	await expect(definition).toHaveText("Continuous Integration / Continuous Delivery");
	await expect(term.getByText("CI/CD", { exact: true })).toBeVisible();
	await expect(term).toHaveCSS("text-decoration-line", "underline");

	const heading = await page.locator("#skills-title").boundingBox();
	expect((await definition.boundingBox())?.y).toBe(heading?.y);

	// ACT - RESUME ANIMATION TIME
	await page.clock.resume();

	// ASSERT - VERIFY THE SETTLED GRID RETAINS ITS DIMENSIONS
	await expect.poll(() => grid.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
	await expect(grid).toHaveJSProperty("offsetHeight", before?.height);
	await expect(term).toBeInViewport({ ratio: 0.999 });

	// ACT - LEAVE THE SKILL
	await page.mouse.move(0, 0);

	// ASSERT - RESTORE THE ORIGINAL ACRONYM
	await expect(term).toHaveText("CI/CD", { useInnerText: true });
});

// TEST FOR MOUSE HOVER ON A TOUCH-CAPABLE DESKTOP
test("allows a moving mouse to hover a skill on a touch-capable desktop", async ({ browser }) => {
	// ARRANGE - OPEN A DESKTOP PAGE WITH TOUCH SUPPORT
	const context = await browser.newContext({ hasTouch: true, viewport: { width: 1280, height: 800 } });
	const page = await openPage(context);

	await page.goto("/en/");

	const term = page.locator('abbr[aria-describedby="MCP"]');
	await revealBelowStickyHeader(term);

	// ACT - TAP THE VISIBLE ACRONYM
	await term.tap();

	// ASSERT - KEEP THE SHORT LABEL
	await expect(term).toHaveText("MCP", { useInnerText: true });

	// ARRANGE - LOCATE ITS CENTER AND FREEZE THE CLOCK
	const box = await term.boundingBox();
	if (!box) throw new Error("The skill must be visible.");

	const x = box.x + box.width / 2;
	const y = box.y + box.height / 2;

	await pauseClock(page);

	// ACT - MOVE THE POINTER WITHIN THE TERM OVER SEVERAL INTERVALS
	for (let i = 0; i < 9; i++) {
		await page.mouse.move(x + (i % 2), y);
		await page.clock.runFor(90);
	}

	// ASSERT - EXPAND DESPITE SMALL POINTER MOVEMENTS
	await expect(term.locator("#MCP")).toBeVisible();

	// ACT - RESUME TIME AND MOVE AWAY
	await page.clock.resume();
	await page.mouse.move(0, 0);

	// ASSERT - WAIT FOR THE SHORT LABEL TO SETTLE
	await expect(term).toHaveText("MCP", { useInnerText: true });
	await expect.poll(() => term.evaluate((el) => el.getAnimations().length)).toBe(0);

	// ACT - RETURN THE POINTER TO THE TERM
	await page.mouse.move(x, y);

	// ASSERT - REVEAL THE DEFINITION AGAIN
	await expect(term.locator("#MCP")).toBeVisible();

	// ACT - DISMISS AND REPEAT THE SAME POINTER COORDINATES
	await page.keyboard.press("Escape");
	await page.mouse.move(x, y);
	await page.clock.fastForward(400);

	// ASSERT - KEEP THE DISMISSED TERM COLLAPSED
	await expect(term).toHaveText("MCP", { useInnerText: true });
	await closePage(page);
});

// TEST FOR SUPPRESSED EXPANSION DURING SCROLLING AND SELECTION
test("does not expand while scrolling, selecting or holding the mouse button", async ({ page }) => {
	// ARRANGE - REVEAL THE ACRONYM AND CONTROL THE HOVER TIMER
	await page.goto("/en/");

	const term = page.locator('abbr[aria-describedby="MCP"]');
	await revealBelowStickyHeader(term);

	await pauseClock(page);

	// ACT - START HOVERING AND SCROLL BEFORE EXPANSION
	await term.hover();

	await page.evaluate(() => new Promise<void>((resolve) => {
		addEventListener("scroll", () => resolve(), { once: true });
		scrollBy({ top: 3, behavior: "instant" });
	}));

	await page.clock.runFor(650);

	// ASSERT - KEEP THE SHORT FORM AFTER SCROLLING
	await expect(term).toHaveText("MCP", { useInnerText: true });

	// ACT - HOLD THE MOUSE BUTTON BEYOND THE DELAY
	await page.mouse.down();
	await page.clock.runFor(650);

	// ASSERT - SUPPRESS EXPANSION WHILE PRESSED
	await expect(term).toHaveText("MCP", { useInnerText: true });

	// ACT - SELECT THE TEXT AND HOVER AGAIN
	await page.mouse.up();
	await term.evaluate((el) => getSelection()?.selectAllChildren(el));
	await page.mouse.move(0, 0);
	await term.hover();
	await page.clock.runFor(650);

	// ASSERT - PRESERVE THE SELECTED TEXT
	expect(await page.evaluate(() => getSelection()?.toString())).toBe("MCP");
});

// TEST FOR KEYBOARD EXPANSION WITH REDUCED MOTION
test("supports keyboard navigation with one definition and reduced motion", async ({ page }) => {
	// ARRANGE - DISABLE MOTION AND LOCATE THE GERMAN SKILL LABEL
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/de/");

	const term = page.locator('abbr[aria-describedby="MCP"]');

	// ASSERT - INCLUDE THE TERM IN KEYBOARD NAVIGATION
	await expect(term).toHaveJSProperty("tabIndex", 0);

	// ACT - FOCUS THE ACRONYM
	await term.focus();

	// ASSERT - REVEAL ITS DEFINITION WITHOUT ANIMATION
	await expect(term.locator("#MCP")).toBeVisible();
	expect(await term.evaluate((el) => el.getAnimations().length)).toBe(0);

	// ACT - TAB TO THE NEXT SKILL
	await page.keyboard.press("Tab");

	// ASSERT - SHOW ONLY THE NEWLY FOCUSED DEFINITION
	const expanded = page.locator("abbr span[lang]:not([hidden])");
	await expect(expanded).toHaveText(["Speech-to-Text"]);

	// ACT - PRESS ESCAPE
	await page.keyboard.press("Escape");

	// ASSERT - CLOSE THE LAST DEFINITION
	await expect(expanded).toHaveCount(0);
});

// TEST FOR STATIC SKILL LABELS ON MOBILE TOUCH SCREENS
test("keeps skill labels static on touch screens", async ({ browser }) => {
	// ARRANGE - OPEN A TOUCH VIEWPORT AND REVEAL THE FRENCH ACRONYM
	const context = await browser.newContext({ hasTouch: true, viewport: { width: 320, height: 620 } });
	const page = await openPage(context);

	await page.goto("/fr/");

	const term = page.locator('abbr[aria-describedby="MCP"]');
	await revealBelowStickyHeader(term);

	// ASSERT - EXCLUDE THE TERM FROM THE TAB ORDER
	await expect(term).toHaveJSProperty("tabIndex", -1);

	// ARRANGE - FREEZE THE EXPANSION TIMER
	await pauseClock(page);

	// ACT - TAP AND WAIT PAST THE HOVER DELAY
	await term.tap();
	await page.clock.runFor(650);

	// ASSERT - KEEP THE SHORT FORM VISIBLE
	await expect(term).toHaveText("MCP", { useInnerText: true });
	await closePage(page);
});

// TEST FOR LOCALIZED LANGUAGE CAPABILITIES WITHOUT TOOLTIPS
test("shows localized language skills without tooltips", async ({ page }) => {
	// ARRANGE - DEFINE CAPABILITY LABELS FOR EACH LOCALE
	for (const [locale, skills] of [
		["en", ["Listening", "Reading", "Speaking", "Writing"]],
		["fr", ["Écouter", "Lire", "Parler", "Écrire"]],
		["de", ["Hören", "Lesen", "Sprechen", "Schreiben"]],
	] as const) {
		// ACT - OPEN THE TRANSLATED PAGE
		await page.goto(`/${locale}/`);

		// ASSERT - CHECK STATIC ROWS, ACCESSIBLE LABELS AND MISSING TRIGGERS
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

// TEST FOR DEFINITION PLACEMENT WITH THE SKILLS HEADING OFFSCREEN
test("keeps the MCP definition near the term when the skills heading is covered", async ({ page }) => {
	// ARRANGE - OPEN THE WIDE DESKTOP LAYOUT
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto("/en/");

	// ACT - SCROLL THE ACRONYM PAST THE HEADING
	const term = page.locator("abbr:has(#MCP)");
	await term.evaluate((element) => scrollTo({ top: element.getBoundingClientRect().top - 157, behavior: "instant" }));

	// ASSERT - VERIFY THE HEADING IS OUTSIDE THE VIEWPORT
	await expect(page.locator("#skills-title")).not.toBeInViewport();

	// ARRANGE - RECORD THE ACRONYM POSITION
	const before = await term.boundingBox();

	// ACT - FOCUS THE TERM
	await term.focus();

	// ASSERT - KEEP THE DEFINITION VISIBLE WITHOUT MOVING THE ACRONYM
	const definition = page.locator("#MCP");
	await expect(definition).toBeInViewport({ ratio: 1 });
	expect(await definition.evaluate((element) => {
		const bounds = element.getBoundingClientRect();
		return bounds.top > (document.querySelector("header") as HTMLElement).getBoundingClientRect().bottom && bounds.bottom <= 157;
	})).toBe(true);
	expect(await term.boundingBox()).toEqual(before);
});
