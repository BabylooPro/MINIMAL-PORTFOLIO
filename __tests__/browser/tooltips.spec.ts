import { expect, type Page } from "@playwright/test";
import { closePage, openPage, test } from "./coverage";
import { expectOverlayStack, revealBelowStickyHeader } from "./helpers";

const acronyms = [
	"SQL", "HTML", "CSS", "MCP", "STT", "TTS", "CI/CD", "AWS", "GCP", "FTP", "SSH", "VPS", "MVC", "MVVM", "TDD", "BDD",
];

async function pauseClock(page: Page): Promise<void> {
	await page.clock.install({ time: 0 });
	await page.clock.pauseAt(1_000);
}

test("limits inline expansion to complete standalone skill labels in the initial HTML", async ({ browser }) => {
	const page = await browser.newPage({ javaScriptEnabled: false });
	for (const locale of ["en", "fr", "de"] as const) {
		await page.goto(`/${locale}/`);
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

test("keeps skill definitions hidden until hover in development", async ({ page }) => {
	const { createServer } = await import("vite");
	const server = await createServer({ server: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
	try {
		await server.listen();
		await page.goto(`${server.resolvedUrls?.local[0]}en/`);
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
		const term = skills.locator('abbr[aria-describedby="MCP"]');
		await revealBelowStickyHeader(term);
		await term.hover();
		await expect(term.locator("#MCP")).toBeVisible();
		await expect(term.getByText("MCP", { exact: true })).toBeVisible();
		await page.mouse.move(0, 0);
		await expect(term).toHaveText("MCP", { useInnerText: true });
	} finally {
		await server.close();
	}
});

test("reveals a native text match beside the section title below the sticky header", async ({ page }) => {
	await page.setViewportSize({ width: 1024, height: 540 });
	await page.goto("/en/#:~:text=Model%20Context%20Protocol");
	const match = page.locator("#MCP");
	await expect(match).not.toHaveAttribute("hidden");
	await expect(match).toHaveText("Model Context Protocol");
	await expect(match.locator("..")).toHaveCSS("text-decoration-line", "underline");
	await expect.poll(() => match.evaluate((el) => {
		const header = document.querySelector("[data-page-header-shell]");
		return el.getBoundingClientRect().top >= (header?.getBoundingClientRect().bottom ?? 0);
	})).toBe(true);
});

test("keeps both forms searchable without scrolling back to a previous match", async ({ page }) => {
	await page.goto("/en/");
	await pauseClock(page);
	const term = page.locator('abbr[aria-describedby="SSH"]');
	const hidden = term.locator('[hidden="until-found"]');

	for (const text of ["Secure Shell", "SSH", "Secure Shell"]) {
		await expect(hidden).toHaveText(text);
		await hidden.dispatchEvent("beforematch");
		await expect(term).toHaveText(text, { useInnerText: true });
		await expect(term.locator("span:last-child")).toHaveAttribute("hidden", "until-found");
	}

	const nextMatch = page.locator("#experience-title");
	await nextMatch.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
	await page.clock.runFor(500);
	await expect(nextMatch).toBeInViewport();
});

test("reveals search-only definitions on native matches without enabling hover or tab stops", async ({ page }) => {
	await page.goto("/fr/");
	const terms = page.locator("span.skill-term");
	await expect(terms).toHaveText([".NET MAUI", "SQF Syntax", "HERMES"], { useInnerText: true });
	await pauseClock(page);
	for (const term of await terms.all()) {
		await expect(term).toHaveJSProperty("tabIndex", -1);
		const definition = term.locator("[id]");
		await term.hover();
		await page.clock.runFor(400);
		await expect(definition).toHaveAttribute("hidden", "until-found");
		await definition.dispatchEvent("beforematch");
		await expect(definition).toBeVisible();
		await expect(term).toHaveCSS("text-decoration-line", "underline");
		await page.keyboard.press("Escape");
		await expect(definition).toHaveAttribute("hidden", "until-found");
	}
});

test("expands after 350 ms of hover and keeps the row in place", async ({ page }) => {
	await page.goto("/fr/");
	const term = page.locator('abbr[aria-describedby="CI/CD"]');
	await revealBelowStickyHeader(term);
	const grid = page.locator("#skills-title + dl");
	const before = await grid.boundingBox();
	await pauseClock(page);
	await term.hover();
	await page.clock.runFor(349);
	expect(await term.innerText()).toBe("CI/CD");
	await page.clock.runFor(1);
	const definition = term.locator("[lang]");
	await expect(definition).toHaveText("Continuous Integration / Continuous Delivery");
	await expect(term.getByText("CI/CD", { exact: true })).toBeVisible();
	await expect(term).toHaveCSS("text-decoration-line", "underline");
	const heading = await page.locator("#skills-title").boundingBox();
	expect((await definition.boundingBox())?.y).toBe(heading?.y);
	await page.clock.resume();
	await expect.poll(() => grid.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
	await expect(grid).toHaveJSProperty("offsetHeight", before?.height);
	await expect(term).toBeInViewport({ ratio: 0.999 });
	await page.mouse.move(0, 0);
	await expect(term).toHaveText("CI/CD", { useInnerText: true });
});

test("allows a moving mouse to hover a skill on a touch-capable desktop", async ({ browser }) => {
	const context = await browser.newContext({ hasTouch: true, viewport: { width: 1280, height: 800 } });
	const page = await openPage(context);
	await page.goto("/en/");
	const term = page.locator('abbr[aria-describedby="MCP"]');
	await revealBelowStickyHeader(term);
	await term.tap();
	await expect(term).toHaveText("MCP", { useInnerText: true });
	const box = await term.boundingBox();
	if (!box) throw new Error("The skill must be visible.");
	const x = box.x + box.width / 2;
	const y = box.y + box.height / 2;
	await pauseClock(page);
	for (let i = 0; i < 9; i++) {
		await page.mouse.move(x + (i % 2), y);
		await page.clock.runFor(90);
	}
	await expect(term.locator("#MCP")).toBeVisible();
	await page.clock.resume();
	await page.mouse.move(0, 0);
	await expect(term).toHaveText("MCP", { useInnerText: true });
	await expect.poll(() => term.evaluate((el) => el.getAnimations().length)).toBe(0);
	await page.mouse.move(x, y);
	await expect(term.locator("#MCP")).toBeVisible();
	await page.keyboard.press("Escape");
	await page.mouse.move(x, y);
	await page.clock.fastForward(400);
	await expect(term).toHaveText("MCP", { useInnerText: true });
	await closePage(page);
});

test("does not expand while scrolling, selecting or holding the mouse button", async ({ page }) => {
	await page.goto("/en/");
	const term = page.locator('abbr[aria-describedby="MCP"]');
	await revealBelowStickyHeader(term);
	await pauseClock(page);
	await term.hover();
	await page.evaluate(() => new Promise<void>((resolve) => {
		addEventListener("scroll", () => resolve(), { once: true });
		scrollBy({ top: 3, behavior: "instant" });
	}));
	await page.clock.runFor(650);
	await expect(term).toHaveText("MCP", { useInnerText: true });
	await page.mouse.down();
	await page.clock.runFor(650);
	await expect(term).toHaveText("MCP", { useInnerText: true });
	await page.mouse.up();
	await term.evaluate((el) => getSelection()?.selectAllChildren(el));
	await page.mouse.move(0, 0);
	await term.hover();
	await page.clock.runFor(650);
	expect(await page.evaluate(() => getSelection()?.toString())).toBe("MCP");
});

test("supports keyboard navigation with one definition and reduced motion", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/de/");
	const term = page.locator('abbr[aria-describedby="MCP"]');
	await expect(term).toHaveJSProperty("tabIndex", 0);
	await term.focus();
	await expect(term.locator("#MCP")).toBeVisible();
	expect(await term.evaluate((el) => el.getAnimations().length)).toBe(0);
	await page.keyboard.press("Tab");
	const expanded = page.locator("abbr span[lang]:not([hidden])");
	await expect(expanded).toHaveText(["Speech-to-Text"]);
	await page.keyboard.press("Escape");
	await expect(expanded).toHaveCount(0);
});

test("keeps skill labels static on touch screens", async ({ browser }) => {
	const context = await browser.newContext({ hasTouch: true, viewport: { width: 320, height: 620 } });
	const page = await openPage(context);
	await page.goto("/fr/");
	const term = page.locator('abbr[aria-describedby="MCP"]');
	await revealBelowStickyHeader(term);
	await expect(term).toHaveJSProperty("tabIndex", -1);
	await pauseClock(page);
	await term.tap();
	await page.clock.runFor(650);
	await expect(term).toHaveText("MCP", { useInnerText: true });
	await closePage(page);
});

test("shows localized language skills without tooltips", async ({ page }) => {
	for (const [locale, skills] of [
		["en", ["Listening", "Reading", "Speaking", "Writing"]],
		["fr", ["Écouter", "Lire", "Parler", "Écrire"]],
		["de", ["Hören", "Lesen", "Sprechen", "Schreiben"]],
	] as const) {
		await page.goto(`/${locale}/`);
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

test("uses a single standard desktop trigger for footer tooltips", async ({ page }) => {
	await page.setViewportSize({ width: 1_280, height: 800 });
	await page.goto("/en/");

	const trigger = page.locator('[data-tooltip-trigger][aria-describedby="footer-version"]');
	const tooltip = page.locator("#footer-version");

	await expect(trigger).toHaveAttribute("aria-label", "Project version");
	await expect(trigger).not.toHaveAttribute("aria-expanded", /.+/);
	await expect(tooltip).toHaveAttribute("role", "tooltip");
	await expect(tooltip.locator("a, button, input, select, textarea")).toHaveCount(0);
	await expect(page.locator("[data-tooltip] summary")).toHaveCount(0);

	await revealBelowStickyHeader(trigger);
	await page.clock.install();
	await trigger.hover();
	await expect(tooltip).toHaveCSS("opacity", "0");
	await page.clock.fastForward(300);
	await expect(tooltip).toHaveCSS("opacity", "1");
	await tooltip.hover();
	await page.clock.fastForward(200);
	await expect(tooltip).toHaveCSS("opacity", "1");

	await page.keyboard.press("Escape");
	await expect(tooltip).toHaveCSS("opacity", "0");
	await page.mouse.move(0, 0);
	await trigger.evaluate((element) => (element as HTMLButtonElement).focus());
	await expect(tooltip).toHaveCSS("opacity", "1");
});

test("opens footer tooltips as toggletips on tablet touch input", async ({ browser }) => {
	const context = await browser.newContext({
		hasTouch: true,
		isMobile: true,
		viewport: { width: 820, height: 1_180 },
	});
	const page = await openPage(context);

	await page.goto("/en/");
	const trigger = page.locator('[data-tooltip-trigger][aria-controls="footer-version"]');
	const tooltip = page.locator("#footer-version");
	await expect(trigger).toBeVisible();
	await expect(trigger).toHaveAttribute("aria-expanded", "false");
	await expect(tooltip).toHaveAttribute("role", "status");
	await expect(tooltip).toHaveAttribute("aria-live", "polite");
	await expect(tooltip).toHaveAttribute("aria-hidden", "true");

	await trigger.click();
	await expect(trigger).toHaveAttribute("aria-expanded", "true");
	await expect(tooltip).toHaveAttribute("aria-hidden", "false");
	await expect(tooltip).toHaveCSS("opacity", "1");
	await page.mouse.click(5, 5);
	await expect(trigger).toHaveAttribute("aria-expanded", "false");
	await expect(tooltip).toHaveAttribute("aria-hidden", "true");

	await closePage(page);
});

test("keeps footer tooltips inside every touch viewport", async ({ browser }) => {
	for (const { locale, viewport } of [
		{ locale: "en", viewport: { width: 390, height: 844 } },
		{ locale: "fr", viewport: { width: 1_125, height: 844 } },
	]) {
		const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport });
		const page = await openPage(context);

		await page.goto(`/${locale}/`);

		const trigger = page.locator('[data-tooltip-trigger][aria-controls="footer-version"]');
		await revealBelowStickyHeader(trigger);
		await trigger.click();

		const tooltip = page.locator("#footer-version");
		await expect(trigger).toHaveAttribute("aria-expanded", "true");
		await expect(tooltip).toHaveCSS("opacity", "1");

		await expectOverlayStack(page, "#footer-version");

		const bounds = await tooltip.evaluate((element) => {
			const { left, right } = element.getBoundingClientRect();
			return { left, right, viewportWidth: window.innerWidth };
		});

		expect(bounds.left).toBeGreaterThanOrEqual(16);
		expect(bounds.right).toBeLessThanOrEqual(bounds.viewportWidth - 16);

		await page.keyboard.press("Escape");
		await expect(trigger).toHaveAttribute("aria-expanded", "false");

		await closePage(page);
	}
});

test("opens overlays by tap on a device that reports desktop pointer capabilities", async ({ browser }) => {
	const context = await browser.newContext({ viewport: { width: 1_280, height: 800 }, hasTouch: true });
	await context.addInitScript(() => {
		const native = window.matchMedia.bind(window);
		window.matchMedia = (query) => {
			const real = native(query);
			if (!query.includes("hover: hover") && !query.includes("(hover)")) return real;

			return {
				media: query,
				matches: true,
				onchange: null,
				addEventListener: (...args: Parameters<MediaQueryList["addEventListener"]>) => real.addEventListener(...args),
				removeEventListener: (...args: Parameters<MediaQueryList["removeEventListener"]>) => real.removeEventListener(...args),
				addListener: (...args: Parameters<MediaQueryList["addListener"]>) => real.addListener(...args),
				removeListener: (...args: Parameters<MediaQueryList["removeListener"]>) => real.removeListener(...args),
				dispatchEvent: (...args: Parameters<MediaQueryList["dispatchEvent"]>) => real.dispatchEvent(...args),
			} as MediaQueryList;
		};
	});

	const page = await openPage(context);
	await page.goto("/en/");


	await expect(page.locator("[data-header-space]")).toHaveAttribute("style", /height:/);
	await expect(page.locator("[data-header-scroll-content]")).toBeVisible();

	expect(await page.evaluate(() => matchMedia("(min-width: 40rem) and (hover: hover) and (pointer: fine)").matches)).toBe(true);

	async function tap(locator: ReturnType<typeof page.locator>): Promise<void> {
		await revealBelowStickyHeader(locator);

		const box = await locator.boundingBox();
		if (!box) throw new Error("The tap target must be laid out.");

		await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
	}

	const tooltipTrigger = page.locator("[data-tooltip-trigger]").first();
	const tooltipPanel = page.locator("[data-tooltip-panel]").first();

	await expect(tooltipPanel).toHaveAttribute("role", "tooltip");
	await tap(tooltipTrigger);
	await expect(tooltipPanel).toHaveAttribute("data-open", "true");

	await tap(tooltipTrigger);
	await expect(tooltipPanel).not.toHaveAttribute("data-open", "true");

	await tap(page.locator("[data-popover-trigger]").first());
	await expect(page.locator("[data-popover-panel]").first()).toBeVisible();

	await page.keyboard.press("Escape");
	await tooltipTrigger.scrollIntoViewIfNeeded();
	await page.mouse.move(5, 5);
	await tooltipTrigger.hover();
	await expect(tooltipPanel).toHaveAttribute("data-open", "true");

	await closePage(page);
});

test("keeps long skill definitions clear of other rows when the heading is partly or completely covered", async ({ page }) => {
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
			await heading.evaluate((title, cover) => {
				title.scrollIntoView({ block: "center" });
				const header = document.querySelector("header");
				if (!header) throw new Error("Missing header");
				scrollBy({ top: title.getBoundingClientRect().top - header.getBoundingClientRect().bottom + cover, behavior: "instant" });
			}, offset);
			await expect(page.locator("[data-page-header]")).toHaveCSS("--scroll", "1");
			for (const id of ["MCP", "CI/CD"]) {
				const term = page.locator(`abbr[aria-describedby="${id}"]`);
				const before = await geometry();
				await term.focus();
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
				await page.keyboard.press("Escape");
				await expect(definition).toHaveAttribute("hidden", "until-found");
			}
		}
	}
});

test("repositions the focused skill while scrolling past both sticky bars and respects Escape", async ({ page }) => {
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

	await page.locator("#skills-title").evaluate((el) => el.scrollIntoView({ block: "center" }));
	await page.locator('abbr[aria-describedby="CSS"]').focus();
	await page.keyboard.press("Tab");
	await expect(term).toBeFocused();
	await expect.poll(placement).toBe("title");

	for (const gap of [8, -1, -60]) {
		await move("#skills-title", gap);
		await expect.poll(placement).toBe(gap > 0 ? "title" : "header");
	}
	await page.setViewportSize({ width: 1440, height: 900 });
	await expect.poll(placement).toBe("margin");
	await page.setViewportSize({ width: 820, height: 1180 });
	await expect.poll(placement).toBe("header");
	await move("abbr:has(#MCP)", -8);
	await expect.poll(placement).toBe("header");
	await move("#experience-title", 0);
	await expect.poll(placement).toBe("masked");
	await expect(definition).toHaveCSS("pointer-events", "none");
	await expect(term).toBeFocused();

	await move("#skills-title", -30);
	await expect.poll(placement).toBe("header");
	await move("#skills-title", 40);
	await expect.poll(placement).toBe("title");
	await page.setViewportSize({ width: 820, height: 720 });
	await term.evaluate((el) => {
		const footer = document.querySelector("footer") as HTMLElement;
		scrollBy({ top: el.getBoundingClientRect().top - footer.getBoundingClientRect().top - 1, behavior: "instant" });
	});
	await expect.poll(placement).toBe("masked");
	await move("#skills-title", 40);
	await expect.poll(placement).toBe("title");
	await expect(term).toBeFocused();

	await page.keyboard.press("Escape");
	for (const gap of [-30, 40]) {
		await move("#skills-title", gap);
		await expect(definition).toHaveAttribute("hidden", "until-found");
		await expect(term).toBeFocused();
	}
});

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

	test("restores the keyboard definition after leaving a different skill", async ({ page }) => {
		for (const id of ["MCP", "CI/CD", "AWS"]) {
			await term(page, id).hover();
			await expectState(page, "MCP", id);
			if (id === "AWS") await expect(term(page, id)).toHaveText("Amazon Web Services", { useInnerText: true });
			await leave(page);
			await expectState(page, "MCP");
		}
	});

	test("restores an inline definition after long and adjacent inline hovers", async ({ page }) => {
		await term(page, "AWS").focus();
		for (const id of ["MCP", "GCP"]) {
			await expect.poll(() => term(page, "AWS").evaluate((el) => el.getAnimations().length)).toBe(0);
			await term(page, id).hover();
			await expectState(page, "AWS", id);
			await leave(page);
			await expectState(page, "AWS");
		}
	});

	test("ignores brief passes and follows the last deliberate hover", async ({ page }) => {
		await pauseClock(page);
		for (const id of ["AWS", "CI/CD", "STT"]) {
			await term(page, id).hover();
			await page.clock.runFor(349);
			await expectState(page, "MCP");
		}
		await leave(page);
		await page.clock.runFor(350);
		await expectState(page, "MCP");
		for (const id of ["AWS", "CI/CD", "STT"]) {
			await term(page, id).hover();
			await page.clock.runFor(350);
			await expectState(page, "MCP", id);
		}
		await leave(page);
		await expectState(page, "MCP");
	});

	test("respects Escape both before and during a temporary hover", async ({ page }) => {
		for (const before of [true, false]) {
			if (before) await page.keyboard.press("Escape");
			await term(page, "CI/CD").hover();
			await expectState(page, "MCP", "CI/CD");
			if (!before) await page.keyboard.press("Escape");
			await leave(page);
			await expectState(page, "MCP", "");
			for (const id of ["#experience-title", "#skills-title"]) {
				await page.locator(id).evaluate((el) => el.scrollIntoView({ block: "center" }));
				await expectState(page, "MCP", "");
			}
			await page.keyboard.press("Tab");
			await expectState(page, "STT");
			await page.keyboard.press("Shift+Tab");
			await expectState(page, "MCP");
		}
	});

	test("gives subsequent keyboard navigation priority over a stationary pointer", async ({ page }) => {
		await pauseClock(page);
		await term(page, "CI/CD").hover();
		await page.clock.runFor(350);
		await expectState(page, "MCP", "CI/CD");
		await page.keyboard.press("Tab");
		await page.clock.runFor(500);
		await expectState(page, "STT");
		await leave(page);
		await expectState(page, "STT");
		await term(page, "AWS").hover();
		await page.clock.runFor(350);
		await expectState(page, "STT", "AWS");
		await term(page, "STT").blur();
		await leave(page);
		await expect(open(page)).toHaveCount(0);
	});

	test("restores at the current scroll position and masks the offscreen term", async ({ page }) => {
		await term(page, "CI/CD").hover();
		await expectState(page, "MCP", "CI/CD");
		const title = page.locator("#skills-title");
		await coverTitle(page);
		await leave(page);
		await expectState(page, "MCP");
		await expect(open(page)).toHaveCSS("position", "fixed");
		await page.locator("#experience-title").evaluate((el) => el.scrollIntoView());
		await expect(open(page)).toHaveCSS("opacity", "0");
		await title.evaluate((el) => el.scrollIntoView({ block: "center" }));
		await expectState(page, "MCP");
		await expect(open(page)).toHaveCSS("opacity", "1");
	});

	test("does not replace a search match or detach selected text on hover", async ({ page }) => {
		await term(page, "CI/CD").hover();
		await expectState(page, "MCP", "CI/CD");
		const match = page.locator("#STT-alias");
		await match.dispatchEvent("beforematch", { bubbles: true });
		await leave(page);
		await expect(match).toBeVisible();
		const box = await match.boundingBox();
		if (!box) throw new Error("Expected a visible spelling match");
		await page.mouse.move(box.x + 2, box.y + box.height / 2);
		await page.mouse.down();
		await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2, { steps: 8 });
		await page.mouse.up();
		const selection = await page.evaluate(() => getSelection()?.toString());
		expect(selection).toContain("peech");
		await pauseClock(page);
		await term(page, "AWS").hover();
		await page.clock.runFor(500);
		await leave(page);
		await expect(open(page)).toHaveId("STT-alias");
		expect(await page.evaluate(() => getSelection()?.toString())).toBe(selection);
	});

	test("restores across desktop widths and keeps mobile static", async ({ page }) => {
		await coverTitle(page);
		for (const width of [1439, 1440, 640, 639]) {
			await term(page, "CI/CD").hover();
			await expectState(page, "MCP", "CI/CD");
			await page.setViewportSize({ width, height: width > 1000 ? 820 : 1180 });
			await leave(page);
			if (width >= 640) {
				await expectState(page, "MCP");
				await expect(open(page)).toHaveCSS("position", width < 1440 ? "fixed" : "absolute");
			}
		}
		await expect(term(page, "MCP")).toHaveJSProperty("tabIndex", -1);
		await expect(open(page)).toHaveCount(0);
		await page.setViewportSize({ width: 640, height: 1180 });
		await expect(term(page, "MCP")).toHaveJSProperty("tabIndex", 0);
		await expect(open(page)).toHaveCount(0);
	});
});

test("keeps the selected alternate spelling attached during an active skill expansion", async ({ page }) => {
	await page.goto("/en/");
	const term = page.locator('abbr[aria-describedby="STT"]');
	await term.focus();
	await expect(term.locator("#STT")).toBeVisible();
	const alias = term.locator("#STT-alias");
	const detached = await alias.evaluate((el) => {
		const observer = new MutationObserver(() => {});
		observer.observe(el.parentElement as HTMLElement, { childList: true });
		el.dispatchEvent(new Event("beforematch", { bubbles: true }));
		const removed = observer.takeRecords().some((record) => [...record.removedNodes].includes(el));
		observer.disconnect();
		return removed;
	});
	expect(detached).toBe(false);
	// THE NATIVE SCROLL CAN MOVE THE TERM OUT FROM UNDER A STATIONARY POINTER
	await term.dispatchEvent("pointerleave");
	await expect(alias).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(term).toHaveText("STT", { useInnerText: true });
});

test("keeps the MCP definition near the term when the skills heading is covered", async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto("/en/");
	const term = page.locator("abbr:has(#MCP)");
	await term.evaluate((element) => scrollTo({ top: element.getBoundingClientRect().top - 157, behavior: "instant" }));
	await expect(page.locator("#skills-title")).not.toBeInViewport();
	const before = await term.boundingBox();
	await term.focus();
	const definition = page.locator("#MCP");
	await expect(definition).toBeInViewport({ ratio: 1 });
	expect(await definition.evaluate((element) => {
		const bounds = element.getBoundingClientRect();
		return bounds.top > (document.querySelector("header") as HTMLElement).getBoundingClientRect().bottom && bounds.bottom <= 157;
	})).toBe(true);
	expect(await term.boundingBox()).toEqual(before);
});

test("skips skill tab stops and keeps the normal spelling after a native alias match", async ({ page }) => {
	await page.goto("/en/");
	const skip = page.getByRole("link", { name: "Skip skills" });
	await skip.focus();
	await expect(skip).toBeInViewport();
	await page.keyboard.press("Enter");
	await expect(page.locator("#languages-title")).toBeInViewport();
	await page.keyboard.press("Tab");
	await expect(page.locator("abbr:focus")).toHaveCount(0);

	for (const id of ["STT", "TTS"]) {
		const term = page.locator(`abbr[aria-describedby="${id}"]`);
		const alias = term.locator('[id$="-alias"]');
		await alias.dispatchEvent("beforematch");
		await expect(alias).toBeInViewport();
		await page.keyboard.press("Escape");
		await expect(term).toHaveText(id, { useInnerText: true });
		await term.focus();
		await expect(term.locator("[lang]")).not.toHaveAttribute("hidden");
		await expect(alias).toHaveAttribute("hidden", "until-found");
	}
});
