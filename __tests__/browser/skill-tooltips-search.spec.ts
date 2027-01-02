import { expect } from "@playwright/test";
import { test } from "./coverage";
import { pauseClock } from "./helpers";

// TEST FOR NATIVE TEXT FRAGMENTS BELOW THE STICKY HEADER
test("reveals a native text match beside the section title below the sticky header", async ({ page }) => {
	// ARRANGE - CHOOSE A SHORT DESKTOP VIEWPORT
	await page.setViewportSize({ width: 1024, height: 540 });

	// ACT - NAVIGATE DIRECTLY TO THE EXPANDED MCP PHRASE
	await page.goto("/en/#:~:text=Model%20Context%20Protocol");

	// ASSERT - REVEAL THE MATCH BESIDE THE UNOBSTRUCTED HEADING
	const match = page.locator("#MCP");
	await expect(match).not.toHaveAttribute("hidden");
	await expect(match).toHaveText("Model Context Protocol");
	await expect(match.locator("..")).toHaveCSS("text-decoration-line", "underline");
	await expect.poll(() => match.evaluate((el) => {
		const header = document.querySelector("[data-page-header-shell]");
		return el.getBoundingClientRect().top >= (header?.getBoundingClientRect().bottom ?? 0);
	})).toBe(true);
});

// TEST FOR REPEATED SEARCH ACROSS LONG AND SHORT SKILL LABELS
test("keeps both forms searchable without scrolling back to a previous match", async ({ page }) => {
	// ARRANGE - PAUSE THE PAGE CLOCK AND LOCATE THE HIDDEN SSH LABEL
	await page.goto("/en/");

	await pauseClock(page);

	const term = page.locator('abbr[aria-describedby="SSH"]');
	const hidden = term.locator('[hidden="until-found"]');

	for (const text of ["Secure Shell", "SSH", "Secure Shell"]) {
		// ASSERT - REQUIRE THE ALTERNATE SPELLING TO BE SEARCHABLE
		await expect(hidden).toHaveText(text);

		// ACT - TRIGGER A NATIVE MATCH
		await hidden.dispatchEvent("beforematch");

		// ASSERT - DISPLAY THE MATCHED FORM
		await expect(term).toHaveText(text, { useInnerText: true });
		await expect(term.locator("span:last-child")).toHaveAttribute("hidden", "until-found");
	}

	// ACT - SCROLL TO A LATER MATCH AND ADVANCE THE CLOCK
	const nextMatch = page.locator("#experience-title");
	await nextMatch.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
	await page.clock.runFor(500);

	// ASSERT - KEEP THE LATER MATCH IN VIEW
	await expect(nextMatch).toBeInViewport();
});

// TEST FOR SEARCH-ONLY SKILLS WITHOUT HOVER OR TAB STOPS
test("reveals search-only definitions on native matches without enabling hover or tab stops", async ({ page }) => {
	// ARRANGE - LOAD THE FRENCH SEARCH-ONLY SKILL LABELS
	await page.goto("/fr/");

	const terms = page.locator("span.skill-term");

	// ASSERT - CHECK THE SHORT LABELS
	await expect(terms).toHaveText([".NET MAUI", "SQF Syntax", "HERMES"], { useInnerText: true });

	// ARRANGE - PAUSE THE HOVER CLOCK
	await pauseClock(page);

	for (const term of await terms.all()) {
		// ASSERT - EXCLUDE THE TERM FROM KEYBOARD NAVIGATION
		await expect(term).toHaveJSProperty("tabIndex", -1);

		// ACT - HOVER BEYOND THE USUAL EXPANSION DELAY
		const definition = term.locator("[id]");
		await term.hover();
		await page.clock.runFor(400);

		// ASSERT - KEEP THE DEFINITION SEARCHABLE BUT HIDDEN
		await expect(definition).toHaveAttribute("hidden", "until-found");

		// ACT - TRIGGER A NATIVE SEARCH MATCH
		await definition.dispatchEvent("beforematch");

		// ASSERT - REVEAL THE DEFINITION
		await expect(definition).toBeVisible();
		await expect(term).toHaveCSS("text-decoration-line", "underline");

		// ACT - DISMISS THE SEARCH MATCH
		await page.keyboard.press("Escape");

		// ASSERT - RESTORE THE SEARCHABLE HIDDEN STATE
		await expect(definition).toHaveAttribute("hidden", "until-found");
	}
});

// TEST FOR ATTACHED SEARCH ALIASES DURING SKILL EXPANSION
test("keeps the selected alternate spelling attached during an active skill expansion", async ({ page }) => {
	// ARRANGE - LOCATE THE ENGLISH SPEECH RECOGNITION TERM
	await page.goto("/en/");

	const term = page.locator('abbr[aria-describedby="STT"]');

	// ACT - FOCUS THE ACRONYM
	await term.focus();

	// ASSERT - REVEAL THE STANDARD DEFINITION
	await expect(term.locator("#STT")).toBeVisible();

	// ACT - SELECT THE ALTERNATE SPELLING AND WATCH FOR REMOVAL
	const alias = term.locator("#STT-alias");

	const detached = await alias.evaluate((el) => {
		const observer = new MutationObserver(() => {});
		observer.observe(el.parentElement as HTMLElement, { childList: true });
		el.dispatchEvent(new Event("beforematch", { bubbles: true }));

		const removed = observer.takeRecords().some((record) => [...record.removedNodes].includes(el));
		observer.disconnect();

		return removed;
	});

	// ASSERT - KEEP THE MATCHED NODE ATTACHED
	expect(detached).toBe(false);

	// ACT - SIMULATE POINTER EXIT CAUSED BY NATIVE SEARCH SCROLLING
	await term.dispatchEvent("pointerleave");

	// ASSERT - KEEP THE ALIAS VISIBLE
	await expect(alias).toBeVisible();

	// ACT - DISMISS THE MATCH
	await page.keyboard.press("Escape");

	// ASSERT - RETURN TO THE ACRONYM
	await expect(term).toHaveText("STT", { useInnerText: true });
});

// TEST FOR SKIPPING SKILL TAB STOPS AND RESTORING MATCHED ALIASES
test("skips skill tab stops and keeps the normal spelling after a native alias match", async ({ page }) => {
	// ARRANGE - LOCATE THE KEYBOARD SHORTCUT PAST THE SKILLS
	await page.goto("/en/");

	const skip = page.getByRole("link", { name: "Skip skills" });

	// ACT - FOCUS THE SKIP LINK
	await skip.focus();

	// ASSERT - BRING THE SHORTCUT INTO VIEW
	await expect(skip).toBeInViewport();

	// ACT - ACTIVATE THE SHORTCUT
	await page.keyboard.press("Enter");

	// ASSERT - REACH THE LANGUAGES HEADING
	await expect(page.locator("#languages-title")).toBeInViewport();

	// ACT - TAB FORWARD
	await page.keyboard.press("Tab");

	// ASSERT - SKIP ALL ACRONYM FOCUS TARGETS
	await expect(page.locator("abbr:focus")).toHaveCount(0);

	for (const id of ["STT", "TTS"]) {
		// ARRANGE - LOCATE THE ALTERNATE SPELLING FOR EACH TERM
		const term = page.locator(`abbr[aria-describedby="${id}"]`);
		const alias = term.locator('[id$="-alias"]');

		// ACT - REVEAL THE ALIAS THROUGH NATIVE FIND
		await alias.dispatchEvent("beforematch");

		// ASSERT - SHOW THE MATCHING ALIAS
		await expect(alias).toBeInViewport();

		// ACT - DISMISS THE MATCH
		await page.keyboard.press("Escape");

		// ASSERT - RESTORE THE ABBREVIATION
		await expect(term).toHaveText(id, { useInnerText: true });

		// ACT - REFOCUS THE ACRONYM
		await term.focus();

		// ASSERT - EXPAND THE NORMAL SPELLING
		await expect(term.locator("[lang]")).not.toHaveAttribute("hidden");
		await expect(alias).toHaveAttribute("hidden", "until-found");
	}
});
