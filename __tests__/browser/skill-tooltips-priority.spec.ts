import { expect, type Page } from "@playwright/test";
import { test } from "./coverage";
import { pauseClock } from "./helpers";

// TEST FOR LONG SKILL DEFINITIONS NEAR AN OBSCURED HEADING
test("keeps long skill definitions clear of other rows when the heading is partly or completely covered", async ({ page }) => {
	// ARRANGE - LOCATE THE HEADING AND ROWS IN EACH RESPONSIVE LAYOUT
	for (const [width, language] of [[640, "de"], [768, "fr"], [1440, "en"]] as const) {
		await page.setViewportSize({ width, height: 800 });
		await page.goto(`/${language}/`);

		const heading = page.locator("#skills-title");
		const rows = page.locator("#skills-title + dl > div");

		const geometry = () => rows.evaluateAll((items) => items.map((item) => {
			const { x, y, width, height } = item.getBoundingClientRect();
			return [x, y, width, height];
		}));

		for (const offset of [12, 96]) {
			// ACT - SCROLL THE HEADING UNDER THE STICKY HEADER
			await heading.evaluate((title, cover) => {
				title.scrollIntoView({ block: "center" });

				const header = document.querySelector("header");
				if (!header) throw new Error("Missing header");

				scrollBy({ top: title.getBoundingClientRect().top - header.getBoundingClientRect().bottom + cover, behavior: "instant" });
			}, offset);

			// ASSERT - CONFIRM THE HEADER IS COMPACT
			await expect(page.locator("[data-page-header]")).toHaveCSS("--scroll", "1");

			for (const id of ["MCP", "CI/CD"]) {
				// ARRANGE - RECORD ROW POSITIONS BEFORE EXPANDING THE TERM
				const term = page.locator(`abbr[aria-describedby="${id}"]`);
				const before = await geometry();

				// ACT - FOCUS THE LONG ACRONYM
				await term.focus();

				// ASSERT - CHECK VISIBILITY, CLEARANCE AND UNCHANGED ROW POSITIONS
				const definition = term.locator("[lang]");
				await expect(definition).toBeInViewport({ ratio: 1 });

				const clear = await definition.evaluate((el) => {
					const box = el.getBoundingClientRect();
					const header = document.querySelector("[data-page-header]") as HTMLElement;
					const edge = header.getBoundingClientRect().bottom;
					const neighbors = document.querySelectorAll("[data-page-header] h1, [data-page-header] [data-role], [data-page-header] a, #skills-title + dl dt, #skills-title + dl li");

					return el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)) &&
						[...neighbors].every((neighbor) => {
							const r = neighbor.getBoundingClientRect();
							const top = header.contains(neighbor) ? r.top : Math.max(edge, r.top);

							return !r.width || r.bottom <= top || box.right <= r.left || box.left >= r.right || box.bottom <= top || box.top >= r.bottom;
						});
				});

				expect(clear, `${language} ${width}px / ${offset}px / ${id}`).toBe(true);
				expect(await geometry()).toEqual(before);

				// ACT - DISMISS THE DEFINITION
				await page.keyboard.press("Escape");

				// ASSERT - KEEP THE COLLAPSED DEFINITION SEARCHABLE
				await expect(definition).toHaveAttribute("hidden", "until-found");
			}
		}
	}
});

// TEST FOR FOCUSED SKILL PLACEMENT BETWEEN STICKY BARS
test("repositions the focused skill while scrolling past both sticky bars and respects Escape", async ({ page }) => {
	// ARRANGE - DEFINE SCROLL OFFSETS AND MEASURE DEFINITION PLACEMENT
	await page.setViewportSize({ width: 820, height: 1180 });
	await page.goto("/fr/");

	const term = page.locator('abbr[aria-describedby="MCP"]');
	const definition = term.locator("#MCP");

	const move = (anchor: string, offset: number) => page.locator(anchor).evaluate((el, gap) => {
		const header = document.querySelector("header") as HTMLElement;
		scrollBy({ top: el.getBoundingClientRect().top - header.getBoundingClientRect().bottom - gap, behavior: "instant" });
	}, offset);

	const placement = () => definition.evaluate((el) => {
		const rect = el.getBoundingClientRect();
		if (getComputedStyle(el).opacity === "0") return "masked";
		if (!el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2))) return "covered";

		const title = (document.querySelector("#skills-title") as HTMLElement).getBoundingClientRect();
		if (rect.left > title.right) return "margin";

		return rect.top === title.top ? "title" : "header";
	});

	// ACT - TAB TO THE ACRONYM FROM THE PRECEDING SKILL
	await page.locator("#skills-title").evaluate((el) => el.scrollIntoView({ block: "center" }));
	await page.locator('abbr[aria-describedby="CSS"]').focus();
	await page.keyboard.press("Tab");

	// ASSERT - PLACE THE FOCUSED DEFINITION BESIDE THE TITLE
	await expect(term).toBeFocused();
	await expect.poll(placement).toBe("title");

	for (const gap of [8, -1, -60]) {
		// ACT - MOVE THE HEADING ACROSS THE STICKY EDGE
		await move("#skills-title", gap);

		// ASSERT - FOLLOW THE AVAILABLE SPACE
		await expect.poll(placement).toBe(gap > 0 ? "title" : "header");
	}

	// ACT - WIDEN TO A DESKTOP VIEWPORT
	await page.setViewportSize({ width: 1440, height: 900 });

	// ASSERT - USE THE OUTER MARGIN
	await expect.poll(placement).toBe("margin");

	// ACT - RETURN TO THE NARROWER VIEWPORT
	await page.setViewportSize({ width: 820, height: 1180 });

	// ASSERT - ALIGN WITH THE HEADER
	await expect.poll(placement).toBe("header");

	// ACT - MOVE THE TERM NEAR THE TOP EDGE
	await move("abbr:has(#MCP)", -8);

	// ASSERT - RETAIN HEADER PLACEMENT
	await expect.poll(placement).toBe("header");

	// ACT - SCROLL PAST THE SKILLS SECTION
	await move("#experience-title", 0);

	// ASSERT - MASK THE DEFINITION AND DISABLE POINTER INTERACTION
	await expect.poll(placement).toBe("masked");
	await expect(definition).toHaveCSS("pointer-events", "none");
	await expect(term).toBeFocused();

	// ACT - BRING THE SKILL BACK UNDER THE HEADER
	await move("#skills-title", -30);

	// ASSERT - RESTORE THE HEADER PLACEMENT
	await expect.poll(placement).toBe("header");

	// ACT - UNCOVER THE SECTION HEADING
	await move("#skills-title", 40);

	// ASSERT - RETURN TO THE TITLE
	await expect.poll(placement).toBe("title");

	// ACT - SHORTEN THE VIEWPORT AND MOVE THE TERM BEHIND THE FOOTER
	await page.setViewportSize({ width: 820, height: 720 });

	await term.evaluate((el) => {
		const footer = document.querySelector("footer") as HTMLElement;
		scrollBy({ top: el.getBoundingClientRect().top - footer.getBoundingClientRect().top - 1, behavior: "instant" });
	});

	// ASSERT - MASK THE COVERED TERM
	await expect.poll(placement).toBe("masked");

	// ACT - REVEAL THE HEADING AGAIN
	await move("#skills-title", 40);

	// ASSERT - RESTORE PLACEMENT AND KEEP FOCUS
	await expect.poll(placement).toBe("title");
	await expect(term).toBeFocused();

	// ACT - DISMISS WITH ESCAPE AND SCROLL ACROSS THE EDGE
	await page.keyboard.press("Escape");

	for (const gap of [-30, 40]) {
		await move("#skills-title", gap);

		// ASSERT - KEEP THE DISMISSED DEFINITION HIDDEN
		await expect(definition).toHaveAttribute("hidden", "until-found");
		await expect(term).toBeFocused();
	}
});

// INTEGRATION TESTS FOR KEYBOARD, HOVER AND SEARCH PRIORITY FOR SKILL DEFINITIONS
test.describe("skill priority", () => {
	test.use({ viewport: { width: 820, height: 1180 } });

	const term = (page: Page, id: string) => page.locator(`abbr[aria-describedby="${id}"]`);
	const open = (page: Page) => page.locator("abbr [id]:not([hidden])");
	const leave = (page: Page) => page.mouse.move(5, 450);

	const coverTitle = (page: Page) => page.locator("#skills-title").evaluate((el) => {
		scrollBy({ top: el.getBoundingClientRect().top - 20, behavior: "instant" });
	});

	async function expectState(page: Page, focus: string, definition = focus): Promise<void> {
		await expect(term(page, focus)).toBeFocused();
		await expect(open(page)).toHaveCount(definition ? 1 : 0);
		if (definition) await expect(open(page)).toHaveId(definition);
	}

	test.beforeEach(async ({ page }) => {
		await page.goto("/fr/");

		await page.locator("#skills-title").evaluate((el) => el.scrollIntoView({ block: "center" }));
		await term(page, "CSS").focus();
		await page.keyboard.press("Tab");
		await expectState(page, "MCP");
	});

	// TEST FOR KEYBOARD DEFINITION AFTER A TEMPORARY HOVER
	test("restores the keyboard definition after leaving a different skill", async ({ page }) => {
		// ACT - HOVER OVER THE FOCUSED TERM AND NEIGHBORING SKILLS
		for (const id of ["MCP", "CI/CD", "AWS"]) {
			await term(page, id).hover();

			// ASSERT - SHOW ITS DEFINITION WHILE RETAINING KEYBOARD FOCUS
			await expectState(page, "MCP", id);
			if (id === "AWS") await expect(term(page, id)).toHaveText("Amazon Web Services", { useInnerText: true });

			// ACT - MOVE AWAY FROM THE SKILL
			await leave(page);

			// ASSERT - RESTORE THE FOCUSED DEFINITION
			await expectState(page, "MCP");
		}
	});

	// TEST FOR INLINE DEFINITION RECOVERY AFTER ADJACENT HOVERS
	test("restores an inline definition after long and adjacent inline hovers", async ({ page }) => {
		// ACT - FOCUS THE INLINE AWS TERM
		await term(page, "AWS").focus();

		for (const id of ["MCP", "GCP"]) {
			// ASSERT - WAIT FOR THE AWS EXPANSION TO FINISH
			await expect.poll(() => term(page, "AWS").evaluate((el) => el.getAnimations().length)).toBe(0);

			// ACT - HOVER OVER A LONG OR NEIGHBORING TERM
			await term(page, id).hover();

			// ASSERT - GIVE THE HOVERED TERM TEMPORARY PRIORITY
			await expectState(page, "AWS", id);

			// ACT - LEAVE THE HOVERED TERM
			await leave(page);

			// ASSERT - RESTORE THE AWS DEFINITION
			await expectState(page, "AWS");
		}
	});

	// TEST FOR BRIEF PASSES VERSUS DELIBERATE SKILL HOVERS
	test("ignores brief passes and follows the last deliberate hover", async ({ page }) => {
		// ARRANGE - PAUSE THE SKILL EXPANSION CLOCK
		await pauseClock(page);

		for (const id of ["AWS", "CI/CD", "STT"]) {
			// ACT - HOVER JUST SHORT OF THE DELAY
			await term(page, id).hover();
			await page.clock.runFor(349);

			// ASSERT - RETAIN THE KEYBOARD DEFINITION
			await expectState(page, "MCP");
		}

		// ACT - LEAVE AND WAIT FOR PENDING TIMERS
		await leave(page);
		await page.clock.runFor(350);

		// ASSERT - DISCARD THE UNFINISHED HOVER
		await expectState(page, "MCP");

		for (const id of ["AWS", "CI/CD", "STT"]) {
			// ACT - HOVER FOR THE FULL DELAY
			await term(page, id).hover();
			await page.clock.runFor(350);

			// ASSERT - SHOW ONLY THE LATEST DELIBERATE HOVER
			await expectState(page, "MCP", id);
		}

		// ACT - LEAVE THE FINAL TERM
		await leave(page);

		// ASSERT - RESTORE THE KEYBOARD DEFINITION
		await expectState(page, "MCP");
	});

	// TEST FOR ESCAPE BEFORE OR DURING A TEMPORARY HOVER
	test("respects Escape both before and during a temporary hover", async ({ page }) => {
		// ACT - HOVER OVER CI/CD WITH OR WITHOUT A PRIOR ESCAPE
		for (const before of [true, false]) {
			if (before) await page.keyboard.press("Escape");
			await term(page, "CI/CD").hover();

			// ASSERT - DISPLAY THE HOVERED DEFINITION
			await expectState(page, "MCP", "CI/CD");

			// ACT - COMPLETE THE DISMISSAL AND LEAVE THE TERM
			if (!before) await page.keyboard.press("Escape");
			await leave(page);

			// ASSERT - KEEP FOCUS WITHOUT AN OPEN DEFINITION
			await expectState(page, "MCP", "");

			for (const id of ["#experience-title", "#skills-title"]) {
				// ACT - SCROLL BETWEEN EXPERIENCE AND SKILLS
				await page.locator(id).evaluate((el) => el.scrollIntoView({ block: "center" }));

				// ASSERT - KEEP THE DISMISSED DEFINITION CLOSED
				await expectState(page, "MCP", "");
			}

			// ACT - TAB TO THE NEXT TERM
			await page.keyboard.press("Tab");

			// ASSERT - SHOW THE NEWLY FOCUSED DEFINITION
			await expectState(page, "STT");

			// ACT - TAB BACK
			await page.keyboard.press("Shift+Tab");

			// ASSERT - REOPEN THE ORIGINAL KEYBOARD DEFINITION
			await expectState(page, "MCP");
		}
	});

	// TEST FOR KEYBOARD NAVIGATION AFTER A STATIONARY HOVER
	test("gives subsequent keyboard navigation priority over a stationary pointer", async ({ page }) => {
		// ARRANGE - FREEZE THE DEFINITION CLOCK
		await pauseClock(page);

		// ACT - HOVER OVER CI/CD UNTIL IT EXPANDS
		await term(page, "CI/CD").hover();
		await page.clock.runFor(350);

		// ASSERT - SHOW THE HOVER OVER THE FOCUSED MCP TERM
		await expectState(page, "MCP", "CI/CD");

		// ACT - TAB WITHOUT MOVING THE POINTER
		await page.keyboard.press("Tab");
		await page.clock.runFor(500);

		// ASSERT - GIVE THE NEWLY FOCUSED TERM PRIORITY
		await expectState(page, "STT");

		// ACT - LEAVE THE OLD POINTER TARGET
		await leave(page);

		// ASSERT - KEEP THE NEW KEYBOARD DEFINITION
		await expectState(page, "STT");

		// ACT - HOVER OVER AWS FOR THE FULL DELAY
		await term(page, "AWS").hover();
		await page.clock.runFor(350);

		// ASSERT - OVERRIDE THE NEW FOCUS TEMPORARILY
		await expectState(page, "STT", "AWS");

		// ACT - BLUR THE FOCUSED TERM AND LEAVE THE HOVER
		await term(page, "STT").blur();
		await leave(page);

		// ASSERT - CLOSE EVERY DEFINITION
		await expect(open(page)).toHaveCount(0);
	});

	// TEST FOR DEFINITION RESTORATION AT THE CURRENT SCROLL POSITION
	test("restores at the current scroll position and masks the offscreen term", async ({ page }) => {
		// ACT - HOVER OVER CI/CD
		await term(page, "CI/CD").hover();

		// ASSERT - SHOW ITS TEMPORARY DEFINITION
		await expectState(page, "MCP", "CI/CD");

		// ACT - COVER THE HEADING AND LEAVE THE HOVERED TERM
		const title = page.locator("#skills-title");
		await coverTitle(page);
		await leave(page);

		// ASSERT - RESTORE THE FOCUSED TERM AT A FIXED POSITION
		await expectState(page, "MCP");
		await expect(open(page)).toHaveCSS("position", "fixed");

		// ACT - SCROLL THE TERM OUT OF VIEW
		await page.locator("#experience-title").evaluate((el) => el.scrollIntoView());

		// ASSERT - MASK THE OFFSCREEN DEFINITION
		await expect(open(page)).toHaveCSS("opacity", "0");

		// ACT - BRING THE HEADING BACK INTO VIEW
		await title.evaluate((el) => el.scrollIntoView({ block: "center" }));

		// ASSERT - REVEAL THE FOCUSED DEFINITION AGAIN
		await expectState(page, "MCP");
		await expect(open(page)).toHaveCSS("opacity", "1");
	});

	// TEST FOR NATIVE SEARCH AND TEXT SELECTION DURING HOVER
	test("does not replace a search match or detach selected text on hover", async ({ page }) => {
		// ACT - HOVER OVER A DIFFERENT SKILL
		await term(page, "CI/CD").hover();

		// ASSERT - SHOW THE TEMPORARY DEFINITION
		await expectState(page, "MCP", "CI/CD");

		// ACT - REVEAL A SEARCH ALIAS AND MOVE THE POINTER AWAY
		const match = page.locator("#STT-alias");
		await match.dispatchEvent("beforematch", { bubbles: true });
		await leave(page);

		// ASSERT - KEEP THE SEARCH MATCH VISIBLE
		await expect(match).toBeVisible();

		// ARRANGE - FIND THE BOUNDARIES OF THE MATCHING TEXT
		const box = await match.boundingBox();
		if (!box) throw new Error("Expected a visible spelling match");

		// ACT - DRAG ACROSS THE ALIAS
		await page.mouse.move(box.x + 2, box.y + box.height / 2);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 8 });
		await page.mouse.up();

		// ASSERT - CONFIRM THE EXPECTED TEXT WAS SELECTED
		const selection = await page.evaluate(() => getSelection()?.toString());
		expect(selection).toContain("peech");

		// ACT - HOVER OVER AWS AND THEN LEAVE
		await pauseClock(page);
		await term(page, "AWS").hover();
		await page.clock.runFor(500);
		await leave(page);

		// ASSERT - PRESERVE THE SELECTED ALIAS AND ITS TEXT
		await expect(open(page)).toHaveId("STT-alias");
		expect(await page.evaluate(() => getSelection()?.toString())).toBe(selection);
	});

	// TEST FOR SKILL PRIORITY ACROSS THE DESKTOP BREAKPOINT
	test("restores across desktop widths and keeps mobile static", async ({ page }) => {
		// ARRANGE - POSITION THE HEADING BEHIND THE HEADER
		await coverTitle(page);

		for (const width of [1439, 1440, 640, 639]) {
			// ACT - HOVER OVER CI/CD
			await term(page, "CI/CD").hover();

			// ASSERT - CHECK HOVER PRIORITY BEFORE RESIZING
			await expectState(page, "MCP", "CI/CD");

			// ACT - RESIZE AND LEAVE THE HOVERED TERM
			await page.setViewportSize({ width, height: width > 1000 ? 820 : 1180 });
			await leave(page);

			// ASSERT - RESTORE THE FOCUSED DEFINITION AT DESKTOP WIDTHS
			if (width >= 640) {
				await expectState(page, "MCP");
				await expect(open(page)).toHaveCSS("position", width < 1440 ? "fixed" : "absolute");
			}
		}

		// ASSERT - EXCLUDE MOBILE SKILLS FROM KEYBOARD NAVIGATION
		await expect(term(page, "MCP")).toHaveJSProperty("tabIndex", -1);
		await expect(open(page)).toHaveCount(0);

		// ACT - RETURN TO THE DESKTOP BREAKPOINT
		await page.setViewportSize({ width: 640, height: 1180 });

		// ASSERT - RESTORE KEYBOARD ACCESS
		await expect(term(page, "MCP")).toHaveJSProperty("tabIndex", 0);
		await expect(open(page)).toHaveCount(0);
	});
});
