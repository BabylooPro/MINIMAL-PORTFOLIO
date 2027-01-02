import { expect, type Page } from "@playwright/test";
import { test } from "./coverage";
import { pauseClock, resizeHeader } from "./helpers";

function waitForSelectionChange(page: Page) {
	return page.evaluate(() => new Promise<void>((resolve) => {
		document.addEventListener("selectionchange", () => resolve(), { once: true });
	}));
}

// TEST FOR TIMED MOBILE ROLE CHANGES AND REDUCED MOTION
test("cycles mobile roles without changing height and cancels a fade for reduced motion", async ({ page }) => {
	// ARRANGE - FREEZE THE MOBILE CLOCK AND RECORD THE ROLE HEIGHT
	await pauseClock(page);
	await page.setViewportSize({ width: 320, height: 844 });
	await page.goto("/en/");

	const rotator = page.locator("[data-mobile-role-rotator]");
	const current = rotator.locator("span[data-role]:not([hidden])");
	const height = await rotator.evaluate((element) => element.getBoundingClientRect().height);

	for (const [role, duration] of [["FullStack Software Engineer", 8_000], ["Mountain Athlete", 3_000]] as const) {
		// ASSERT - CHECK THE CURRENT ROLE AND RESERVED HEIGHT
		await expect(current).toHaveText(role);
		expect(await rotator.evaluate((element) => element.getBoundingClientRect().height)).toBe(height);

		// ACT - ADVANCE TO JUST BEFORE THE DEADLINE
		await page.clock.fastForward(duration - 1);

		// ASSERT - KEEP THE ROLE FULLY VISIBLE
		await expect(rotator).not.toHaveAttribute("data-role-fading");

		// ACT - REACH THE FADE DEADLINE
		await page.clock.fastForward(1);

		// ASSERT - START THE FADE
		await expect(rotator).toHaveAttribute("data-role-fading", "");

		// ACT - FINISH THE TRANSITION
		await page.clock.fastForward(100);
	}

	// ACT - ENABLE REDUCED MOTION DURING THE NEXT FADE
	await page.clock.fastForward(8_000);

	await page.emulateMedia({ reducedMotion: "reduce" });

	// ASSERT - CANCEL THE PENDING TRANSITION
	await expect(rotator).not.toHaveAttribute("data-role-fading");

	// ACT - ADVANCE BEYOND A FULL CYCLE
	await page.clock.fastForward(12_000);

	// ASSERT - KEEP THE PROFESSION VISIBLE
	await expect(current).toHaveText("FullStack Software Engineer");
});

for (const [locale, profession, sport] of [
	["fr", "Ingénieur", "Athlète"],
	["en", "FullStack", "Mountain"],
	["de", "FullStack", "Bergsportler"],
] as const) {
	// TEST FOR SELECTING LOCALIZED TEXT IN THE RESERVED ROLE AREA
	test(`selects the visible mobile role through the reserved grid area in ${locale}`, async ({ page }) => {
		// ARRANGE - LOAD THE MOBILE ROTATOR AND RECORD ITS HEIGHT
		await pauseClock(page);
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto(`/${locale}/`);

		const rotator = page.locator("[data-mobile-role-rotator]");
		const visible = rotator.locator("[data-role]:not([hidden])");
		const height = await rotator.evaluate((element) => element.getBoundingClientRect().height);
		const selection = () => page.evaluate(() => getSelection()?.toString().trim());

		for (const [word, duration] of [[profession, 8_000], [sport, 3_000]] as const) {
			// ASSERT - LOCATE THE EXPECTED VISIBLE WORD
			await expect(visible).toContainText(word);

			// ACT - MEASURE TEXT HIT TARGETS ACROSS THE GRID
			const line = await visible.evaluate((element) => {
				const text = document.createRange();
				text.selectNodeContents(element);

				const [rect, ...rest] = text.getClientRects();
				if (!rect) throw new Error("The visible role has no text");

				const last = rest.at(-1) ?? rect;

				const hits = [0.15, 0.5, 0.85].flatMap((x) =>
					[0.25, 0.5, 0.75].map((y) => document.elementFromPoint(rect.left + x * rect.width, rect.top + y * rect.height) === element)
				);

				return { x: rect.left, y: rect.top + rect.height / 2, endX: last.right, endY: last.top + last.height / 2, hits, title: element.textContent };
			});

			// ASSERT - VERIFY THE VISIBLE LINE IS SELECTABLE
			expect.soft(line.hits.filter(Boolean)).toHaveLength(9);

			// ACT - DOUBLE-CLICK THE FIRST WORD
			await page.mouse.dblclick(line.x + 5, line.y);

			// ASSERT - SELECT ONLY THAT WORD
			expect.soft(await selection()).toBe(word);

			// ACT - CLICK OUTSIDE THE ROLE
			await page.mouse.click(2, 2);
			await page.clock.runFor(50);

			// ASSERT - CLEAR THE SELECTION
			expect(await selection()).toBe("");

			// ACT - DRAG ACROSS THE ENTIRE TITLE
			await page.mouse.move(line.x + 1, line.y);
			await page.mouse.down();
			await page.mouse.move(line.endX - 1, line.endY, { steps: 8 });
			await page.mouse.up();

			// ASSERT - SELECT THE COMPLETE ROLE
			expect(await selection()).toBe(line.title);

			// ACT - ADVANCE BEYOND THE ROTATION DEADLINE
			await page.clock.runFor(50);
			await page.clock.fastForward(duration + 150);

			// ASSERT - KEEP THE SELECTED ROLE AND HEIGHT UNCHANGED
			await expect(visible).toContainText(word);
			expect(await selection()).toBe(line.title);
			expect(await rotator.evaluate((element) => element.getBoundingClientRect().height)).toBe(height);

			// ACT - CLEAR THE SELECTION AND ALLOW THE NEXT ROTATION
			await Promise.all([
				waitForSelectionChange(page),
				page.mouse.click(2, 2),
			]);

			await page.clock.runFor(duration + 150);
		}

		// ASSERT - RETURN TO THE PROFESSION AFTER BOTH ROLES
		await expect(visible).toContainText(profession);
	});

	// TEST FOR ROLE SELECTION ACROSS MOBILE AND DESKTOP LAYOUTS
	test(`keeps both header roles selected across viewport changes in ${locale}`, async ({ page, context, browserName }) => {
		// ARRANGE - TRACK ERRORS AND RECORD REFERENCE GEOMETRY FOR EACH WIDTH
		const errors: string[] = [];
		page.on("pageerror", (error) => errors.push(error.message));

		await pauseClock(page);
		await page.setViewportSize({ width: 1440, height: 844 });
		await page.goto(`/${locale}/`);

		const role = page.locator("#role");
		const visible = role.locator("[data-role]:not([hidden])");

		const geometry = () => page.evaluate(() => ["header", "#role", "#profile-title"].map((selector) => {
			const box = (document.querySelector(selector) as HTMLElement).getBoundingClientRect();
			return [box.x, box.y, box.width, box.height];
		}));

		const reference = new Map<number, number[][]>();

		for (const width of [320, 390, 639, 640, 1440]) {
			await resizeHeader(role, width);
			reference.set(width, await geometry());
		}

		for (const [word, duration, next] of [[sport, 3_000, profession], [profession, 8_000, sport]] as const) {
			// ARRANGE - LOCATE THE DESKTOP ROLE AND CHOOSE DRAG ENDPOINTS
			await resizeHeader(role, 1440);

			const target = visible.filter({ hasText: word });
			const box = await target.boundingBox();
			if (!box) throw new Error(word);

			const y = box.y + box.height / 2;
			const start = box.x + 1;
			const end = box.x + box.width - 1;

			// ACT - SELECT THE ROLE IN THE REQUESTED DIRECTION
			await page.mouse.move(word === sport ? end : start, y);
			await page.mouse.down();
			await page.mouse.move(word === sport ? start : end, y, { steps: 6 });
			await page.mouse.up();

			// ASSERT - CHECK THE INITIAL SELECTION AGAINST THE FULL TITLE
			const title = await target.textContent();

			const selection = () => page.evaluate(() => {
				const current = getSelection();
				return [current?.toString(), current?.anchorOffset, current?.focusOffset, current?.direction];
			});

			const original = await selection();

			expect(original[0]).toBe(title);

			for (const width of [390, 320, 390, 1440, 639, 640, 639]) {
				// ACT - RESIZE THE HEADER AND ADVANCE BEYOND A ROLE CYCLE
				await resizeHeader(role, width);
				await page.clock.fastForward(12_000);

				// ASSERT - VERIFY VISIBILITY, SELECTION IDENTITY AND ORIGINAL GEOMETRY
				await expect(visible).toHaveCount(width < 640 ? 1 : 2);
				if (width < 640) await expect(role.locator("[data-role]").first()).toContainText(word);
				expect(await selection()).toEqual(original);
				await expect(target).toBeInViewport({ ratio: 1 });
				await expect(role).toHaveCSS("opacity", "1");
				expect(await target.evaluate((element) => {
					const current = getSelection();
					if (!current || current.isCollapsed || !element.contains(current.anchorNode) || !element.contains(current.focusNode)) return false;

					const lines = [...current.getRangeAt(0).getClientRects()].filter((line) => line.width > 0);

					return lines.length > 0 && lines.every((line) => document.elementFromPoint(line.x + line.width / 2, line.y + line.height / 2) === element);
				})).toBe(true);
				expect(await geometry()).toEqual(reference.get(width));
				expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
				await expect(page.locator("header [hreflang]")).toHaveCount(3);
			}

			if (browserName === "chromium") {
				// ARRANGE - ENABLE CLIPBOARD READS IN CHROMIUM
				await context.grantPermissions(["clipboard-read"]);

				// ACT - COPY THE SELECTED TITLE
				await page.keyboard.press("ControlOrMeta+c");

				// ASSERT - PRESERVE THE COMPLETE TITLE ON THE CLIPBOARD
				expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(title);
			}

			// ACT - CLEAR THE SELECTION AND ADVANCE THE CLOCK
			await Promise.all([
				waitForSelectionChange(page),
				page.mouse.click(2, 2),
			]);

			await page.clock.runFor(duration + 150);

			// ASSERT - RESUME WITH THE NEXT ROLE
			await expect(visible).toContainText(next);
		}

		// ACT - SELECT THE WHOLE DESKTOP DOCUMENT
		await resizeHeader(role, 1440);
		await page.keyboard.press("ControlOrMeta+a");

		// ASSERT - INCLUDE BOTH TITLES IN ORDER WITHOUT PAGE ERRORS
		expect(await page.evaluate(() => getSelection()?.toString())).toContain((await visible.allTextContents()).join(" | "));
		expect(errors).toEqual([]);
	});
}

// TEST FOR CONSECUTIVE NATIVE FIND MATCHES IN MOBILE ROLES
test("keeps successive mobile role matches attached and searchable in forward order", async ({ page }) => {
	// ARRANGE - RECORD THE FRENCH MOBILE ROLE HEIGHT
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/fr/");

	const rotator = page.locator("[data-mobile-role-rotator]");
	const roles = rotator.locator("[data-role]");
	const height = await rotator.evaluate((element) => element.getBoundingClientRect().height);

	for (const title of ["Athlète de montagne", "Ingénieur Logiciel FullStack", "Athlète de montagne"]) {
		// ARRANGE - LOCATE THE NEXT MATCHING ROLE
		const match = roles.filter({ hasText: title });

		// ASSERT - REQUIRE THE ROLE TO BE HIDDEN BUT SEARCHABLE
		await expect(match).toHaveAttribute("hidden", "until-found");

		// ACT - REVEAL THE ROLE THROUGH NATIVE FIND
		const attached = await match.evaluate((element) => {
			const parent = element.parentElement as HTMLElement;
			const observer = new MutationObserver(() => { });

			observer.observe(parent, { childList: true });
			element.dispatchEvent(new Event("beforematch", { bubbles: true }));

			const removed = observer.takeRecords().some((record) => [...record.removedNodes].includes(element));
			observer.disconnect();

			return !removed;
		});

		// ASSERT - KEEP THE MATCHED NODE ATTACHED AND THE LAYOUT STABLE
		expect(attached).toBe(true);
		await expect(roles.first()).toHaveText(title);
		await expect(roles.first()).not.toHaveAttribute("hidden");
		await expect(roles.last()).toHaveAttribute("hidden", "until-found");
		await expect(roles.last()).toHaveCSS("content-visibility", "hidden");
		expect(await rotator.evaluate((element) => element.getBoundingClientRect().height)).toBe(height);
	}

	// ACT - EXPAND TO THE DESKTOP BREAKPOINT
	await page.setViewportSize({ width: 640, height: 844 });

	// ASSERT - RESTORE BOTH TITLES IN READING ORDER
	await expect(rotator).toHaveText("Ingénieur Logiciel FullStack | Athlète de montagne", { useInnerText: true });
});

for (const order of ["focus first", "selection first"] as const)
	// TEST FOR SEARCH FOCUS AND SELECTION ORDER IN A SCROLLED HEADER
	test(`keeps a scrolled mobile role match attached on search return with ${order}`, async ({ page }) => {
		// ARRANGE - FREEZE THE CLOCK AND SCROLL THE GERMAN MOBILE PAGE
		await pauseClock(page);
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto("/de/");

		await page.evaluate(() => scrollTo({ top: 900, behavior: "instant" }));
		await page.clock.runFor(100);

		const sport = page.locator("#role [data-role]").filter({ hasText: "Bergsportler" });

		// ACT - REVEAL THE SPORT MATCH AND RETURN FOCUS IN THE CHOSEN ORDER
		await sport.dispatchEvent("beforematch", { bubbles: true });
		if (order === "selection first") await sport.selectText();
		await page.evaluate(() => window.dispatchEvent(new FocusEvent("focus")));
		await page.clock.runFor(16);

		// ASSERT - KEEP THE MATCHED ROLE VISIBLE
		await expect(sport).not.toHaveAttribute("hidden");

		// ACT - COMPLETE SELECTION AND ADVANCE PAST THE DEADLINE
		if (order === "focus first") await sport.selectText();
		await page.clock.runFor(3_100);

		// ASSERT - PRESERVE THE SELECTED NODE
		expect(await sport.evaluate((role) => {
			const selection = getSelection();
			return [scrollY > 0, role.hasAttribute("hidden"), role.contains(selection?.anchorNode ?? null), selection?.toString()];
		})).toEqual([true, false, true, "Bergsportler"]);

		// ACT - CLICK OUTSIDE THE SEARCH MATCH
		await page.mouse.click(2, 2);

		// ASSERT - RETURN THE SPORT ROLE TO ITS SEARCHABLE HIDDEN STATE
		await expect(sport).toHaveAttribute("hidden", "until-found");
	});

// TEST FOR CANCELLED AND REPLACED ROLE SEARCHES
test("releases an unselected mobile role after search cancellation or replacement", async ({ page }) => {
	// ARRANGE - PREPARE MOBILE ROLE MATCHES WITH REDUCED MOTION
	await pauseClock(page);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/en/");

	const roles = page.locator("#role [data-role]");
	const sport = roles.filter({ hasText: "Mountain Athlete" });
	const job = roles.filter({ hasText: "FullStack" });

	const reveal = async () => {
		await sport.dispatchEvent("beforematch", { bubbles: true });
		await page.evaluate(() => window.dispatchEvent(new FocusEvent("focus")));
		await page.clock.runFor(16);
		await expect(sport).not.toHaveAttribute("hidden");
	};

	// ACT - REVEAL A MATCH AND LET ITS SELECTION WINDOW EXPIRE
	await reveal();
	await page.clock.runFor(3_000);

	// ASSERT - HIDE THE UNSELECTED ROLE
	await expect(sport).toHaveAttribute("hidden", "until-found");

	// ACT - REPLACE THE SPORT MATCH WITH THE PROFESSION
	await reveal();
	await job.dispatchEvent("beforematch", { bubbles: true });
	await job.selectText();
	await page.clock.runFor(3_100);

	// ASSERT - KEEP ONLY THE REPLACEMENT SELECTED
	expect(await page.evaluate(() => getSelection()?.toString())).toBe("FullStack Software Engineer");
	await expect(job).not.toHaveAttribute("hidden");
});

// TEST FOR ROTATION AFTER RELEASING SELECTED TEXT
test("holds a selected mobile role past its deadline and resumes after deselection", async ({ page }) => {
	// ARRANGE - FREEZE THE MOBILE ROLE CLOCK
	await pauseClock(page);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/en/");

	const rotator = page.locator("[data-mobile-role-rotator]");
	const visible = rotator.locator("[data-role]:not([hidden])");

	for (const [title, duration] of [["FullStack Software Engineer", 8_000], ["Mountain Athlete", 3_000]] as const) {
		// ASSERT - CHECK THE ROLE BEFORE SELECTION
		await expect(visible).toHaveText(title);

		// ACT - SELECT THE TITLE AND REACH THE ROTATION DEADLINE
		await Promise.all([waitForSelectionChange(page), visible.selectText()]);
		await page.clock.fastForward(duration);

		// ASSERT - SUPPRESS THE FADE
		await expect(rotator).not.toHaveAttribute("data-role-fading");

		// ACT - ADVANCE THROUGH THE NORMAL FADE INTERVAL
		await page.clock.fastForward(100);

		// ASSERT - KEEP THE SELECTED TITLE VISIBLE
		await expect(visible).toHaveText(title);
		expect(await page.evaluate(() => getSelection()?.toString())).toBe(title);

		// ACT - CLEAR THE ROLE SELECTION
		await Promise.all([waitForSelectionChange(page), page.mouse.click(2, 2)]);

		// ASSERT - CHECK THAT THE SELECTION COLLAPSED
		expect(await page.evaluate(() => getSelection()?.isCollapsed)).toBe(true);

		// ACT - ALLOW THE NEXT ROTATION
		await page.clock.runFor(duration + 150);
	}

	// ASSERT - RETURN TO THE PROFESSION AFTER A FULL CYCLE
	await expect(visible).toHaveText("FullStack Software Engineer");
});

// TEST FOR SEARCHABLE ROLES WITH REDUCED MOTION
test("keeps the mobile profession static and the other role searchable with reduced motion", async ({ page }) => {
	// ARRANGE - LOAD THE MOBILE PAGE WITH MOTION DISABLED
	await page.clock.install();
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/en/");

	// ACT - ADVANCE BEYOND THE NORMAL CYCLE
	await page.clock.fastForward(15_000);

	// ASSERT - KEEP THE PROFESSION VISIBLE AND THE SPORT SEARCHABLE
	await expect(page.locator("span[data-role]:not([hidden])")).toHaveText("FullStack Software Engineer");
	await expect(page.locator('span[data-role][hidden="until-found"]')).toHaveText("Mountain Athlete");
});

// TEST FOR ACCESSIBLE IDENTITY WHILE MOBILE ROTATION IS PAUSED
test("keeps one accessible identity and pauses the mobile rotation away from the top", async ({ page }) => {
	// ARRANGE - LOAD THE MOBILE HEADER WITH A CONTROLLED CLOCK
	await pauseClock(page);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/en/");

	// ASSERT - EXPOSE ONE ACCESSIBLE NAME
	await expect(page.locator("h1")).toHaveAccessibleName("Max Remy");

	// ACT - ADVANCE TO THE SPORT ROLE
	const job = page.locator("span[data-role]:not([hidden])");
	await page.clock.fastForward(8_000);
	await page.clock.fastForward(100);

	// ASSERT - DISPLAY THE SPORT TITLE
	await expect(job).toHaveText("Mountain Athlete");

	// ACT - SCROLL AWAY FROM THE TOP
	await page.evaluate(() => scrollTo(0, 800));

	// ASSERT - COLLAPSE THE CONTACT ROWS
	await expect(page.locator("#contacts")).toHaveCSS("height", "0px");

	// ACT - LET THE HEADER SETTLE
	await page.clock.runFor(100);

	// ASSERT - RESTORE THE PROFESSION
	await expect(job).toHaveText("FullStack Software Engineer");

	// ACT - REACH THE NEXT ROTATION DEADLINE
	await page.clock.fastForward(8_000);

	// ASSERT - SKIP THE FADE WHILE SCROLLED
	await expect(page.locator("[data-role-fading]")).toHaveCount(0);

	// ACT - SCROLL BACK TO THE TOP
	await page.evaluate(() => scrollTo(0, 0));

	// ASSERT - EXPAND THE CONTACT ROWS
	await expect(page.locator("#contacts")).not.toHaveCSS("height", "0px");

	// ACT - ADVANCE THROUGH ANOTHER ROTATION
	await page.clock.runFor(8_200);

	// ASSERT - DISPLAY THE SPORT AGAIN
	await expect(job).toHaveText("Mountain Athlete");
});
