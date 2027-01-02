import { expect, type Page } from "@playwright/test";
import { test } from "./coverage";

// TEST FOR BACK-TO-TOP FOCUS WITH AND WITHOUT MODIFIERS
test("returns focus to the header only for an unmodified back-to-top click", async ({ page }) => {
	// ARRANGE - LOAD THE PAGE AND LOCATE THE RETURN LINK
	await page.goto("/en/");

	const link = page.locator("[data-back-to-top]");

	// ACT - SCROLL TO THE BOTTOM
	await page.evaluate(() => scrollTo(0, document.body.scrollHeight));

	// ASSERT - SHOW THE RETURN LINK
	await expect(link).toBeVisible();

	// ACT - CONTROL-CLICK THE LINK
	await link.click({ modifiers: ["Control"] });

	// ASSERT - PRESERVE THE CURRENT SCROLL POSITION
	await expect(link).toBeVisible();
	expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);

	// ACT - CLICK WITHOUT MODIFIERS
	await link.click();

	// ASSERT - RESTORE HEADER FOCUS, TOP POSITION AND THE ORIGINAL URL
	await expect(page.locator("[data-page-top]")).toBeFocused();
	await expect(link).toBeHidden();
	await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
	await expect(page).toHaveURL(/\/en\/$/);
});

// TEST FOR CONTACT HIT TARGETS AFTER TEXT ENLARGEMENT
test("keeps contacts clickable and the profile clear when text grows without a resize", async ({ page, browserName }) => {
	// ARRANGE - PREPARE BROWSER FONT CONTROLS AND RESPONSIVE VIEWPORTS
	const session = browserName === "chromium" ? await page.context().newCDPSession(page) : undefined;

	for (const width of [390, 820, 640]) {
		await page.setViewportSize({ width, height: 915 });
		await page.goto("/fr/");

		// ASSERT - REQUIRE THE THREE MEASURED CONTACTS
		await expect(page.locator("#contacts")).toHaveAttribute("style", /height/);
		await expect(page.locator("#contacts [data-contact]")).toHaveCount(3);

		// ACT - CHANGE THE TEXT SIZE WITHOUT RESIZING THE VIEWPORT
		for (const size of width === 640 && session ? [200, 100] : [120, 150, 100]) {
			if (width === 640 && session) {
				const standard = 16 * size / 100;
				await session.send("Page.setFontSizes", { fontSizes: { standard } });

				// ASSERT - CONFIRM THE REQUESTED BROWSER FONT SIZE
				await expect(page.locator("html")).toHaveCSS("font-size", `${standard}px`);
			} else await page.evaluate((value) => { document.documentElement.style.fontSize = `${value}%` }, size);

			// ASSERT - CHECK HIT TARGETS, ROW SEPARATION AND PROFILE CLEARANCE
			await expect.poll(() => page.evaluate(() => {
				const links = Array.from(document.querySelectorAll<HTMLAnchorElement>("#contacts a"));
				const boxes = links.map((link) => link.getBoundingClientRect());

				const missed = links.filter((link, index) => {
					const { x, y, width, height } = boxes[index] as DOMRect;

					return [0.2, 0.5, 0.8].some((fraction) =>
						document.elementFromPoint(x + width * fraction, y + height / 2)?.closest("a") !== link
					);
				});

				const overlaps = boxes.some((box, index) => boxes.slice(index + 1).some((other) =>
					box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top
				));

				const header = document.querySelector("header")?.getBoundingClientRect();
				const title = document.querySelector("#profile-title")?.getBoundingClientRect();

				return {
					missed: missed.map((link) => link.href),
					overlaps,
					profileClear: header && title && header.bottom <= title.top,
				};
			}), { message: `${width}px at ${size}% root font size` }).toEqual({ missed: [], overlaps: false, profileClear: true });
		}
	}
});

// TEST FOR MOBILE LAYOUT RECOVERY AFTER RESIZE AND SCROLL CYCLES
test("restores fresh mobile header geometry after resizing and repeated scroll cycles", async ({ page }) => {
	// ARRANGE - TRACK PAGE ERRORS AND DEFINE HEADER MEASUREMENTS
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.message));

	const measure = () => page.evaluate(() => {
		const box = (element: Element) => {
			const { x, y, width, height } = element.getBoundingClientRect();
			return [x, y, width, height];
		};

		const header = document.querySelector("header") as HTMLElement;
		const title = document.querySelector("#profile-title") as HTMLElement;
		const role = document.querySelector("[data-mobile-role-rotator]") as HTMLElement;

		return {
			header: box(header),
			reserved: box(header.parentElement as HTMLElement),
			role: box(role),
			contacts: Array.from(header.querySelectorAll("#contacts p, #contacts a"), box),
			profile: box(title),
			gap: title.getBoundingClientRect().top - header.getBoundingClientRect().bottom,
		};
	});

	for (const width of [375, 390]) {
		// ARRANGE - LOAD THE FRENCH PAGE AT THE REFERENCE WIDTH
		const viewport = { width, height: 812 };

		await page.setViewportSize(viewport);
		await page.goto("/fr/");

		// ASSERT - CHECK THE INITIAL CONTACT LAYOUT AND PROFILE GAP
		await expect(page.locator("#contacts")).toHaveAttribute("style", /height/);

		const fresh = await measure();
		expect(fresh.gap).toBe(24);

		// ACT - SHRINK THE HEADER AND RESTORE THE ORIGINAL WIDTH
		await page.setViewportSize({ ...viewport, width: 320 });
		await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

		await page.setViewportSize(viewport);

		// ASSERT - RECOVER THE INITIAL GEOMETRY
		await expect.poll(measure).toEqual(fresh);

		// ACT - NARROW THE VIEWPORT AND REVEAL A HIDDEN ROLE THROUGH FIND
		await page.setViewportSize({ ...viewport, width: 320 });

		const sport = page.locator('[data-mobile-role-rotator] [data-role][hidden="until-found"]');
		await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
		await sport.dispatchEvent("beforematch", { bubbles: true });

		// ASSERT - SHOW THE MATCHED ROLE
		await expect(page.locator("span[data-role]:not([hidden])")).toHaveText("Athlète de montagne");

		// ACT - RESTORE THE ORIGINAL WIDTH
		await page.setViewportSize(viewport);

		// ASSERT - MATCH THE FRESH LAYOUT
		await expect.poll(measure).toEqual(fresh);

		for (let cycle = 0; cycle < 3; cycle++) {
			// ACT - SCROLL PAST THE CONTACT ROWS
			await page.evaluate(() => scrollTo({ top: 420, behavior: "instant" }));

			// ASSERT - COLLAPSE THEIR HEIGHT
			await expect(page.locator("#contacts")).toHaveCSS("height", "0px");

			// ACT - RETURN TO THE TOP
			await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));

			// ASSERT - RESTORE THE INITIAL MEASUREMENTS
			await expect.poll(measure).toEqual(fresh);
		}
	}

	// ASSERT - REQUIRE AN ERROR-FREE RESIZE SEQUENCE
	expect(errors).toEqual([]);
});

// TEST FOR CONTACT LAYOUT ACROSS THE DESKTOP BREAKPOINT
test("recalculates the contact rows across the desktop breakpoint while scrolling", async ({ page }) => {
	// ARRANGE - START JUST BELOW THE DESKTOP WIDTH
	await page.setViewportSize({ width: 639, height: 800 });
	await page.goto("/fr/");

	const details = page.locator("#contacts");

	for (const width of [639, 640, 639]) {
		// ACT - RESIZE ACROSS THE BREAKPOINT
		await page.setViewportSize({ width, height: 800 });

		// ASSERT - VERIFY ROLE VISIBILITY FOR THE CURRENT WIDTH
		await expect(page.locator("[data-mobile-role-rotator] [data-role]:not([hidden])")).toHaveCount(width >= 640 ? 2 : 1);

		// ACT - COLLAPSE THE HEADER BY SCROLLING
		await page.evaluate(() => scrollTo({ top: 250, behavior: "instant" }));

		// ASSERT - REQUIRE ZERO CONTACT HEIGHT
		await expect(details).toHaveCSS("height", "0px");

		// ACT - RETURN TO THE TOP
		await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));

		// ASSERT - CHECK THAT ALL CONTACT ROWS FIT AGAIN
		await expect(details.locator("[hidden]")).toHaveCount(0);
		await expect.poll(() => details.evaluate((element) => {
			const row = element.lastElementChild as HTMLElement;
			const contacts = element.children[1] as HTMLElement;

			return row.getBoundingClientRect().top === contacts.getBoundingClientRect().top;
		})).toBe(width >= 640);
	}
});

// TEST FOR MOBILE HEADER RESTORATION AFTER PRINTING
test("restores the compact mobile header after printing", async ({ page }) => {
	// ARRANGE - LOAD THE MOBILE PAGE AND LOCATE HEADER DETAILS
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/en/");

	const details = page.locator("[data-header-scroll-content]");

	// ACT - COLLAPSE THE HEADER
	await page.evaluate(() => scrollTo({ top: 200, behavior: "instant" }));

	// ASSERT - CONFIRM THE COMPACT HEIGHT
	await expect(details).toHaveCSS("height", "0px");

	// ACT - ENTER PRINT MODE
	await page.evaluate(() => dispatchEvent(new Event("beforeprint")));

	// ASSERT - REVEAL ALL HEADER DETAILS
	await expect(details.locator("[hidden]")).toHaveCount(0);
	await expect(details).not.toHaveCSS("height", "0px");

	// ACT - LEAVE PRINT MODE
	await page.evaluate(() => dispatchEvent(new Event("afterprint")));

	// ASSERT - RESTORE THE COMPACT HEIGHT
	await expect(details).toHaveCSS("height", "0px");
	await expect(details.locator('[hidden="until-found"]')).toHaveCount(4);
});

function measureSeparators() {
	const header = document.querySelector("[data-page-header] > div > div");
	const footer = document.querySelector("[data-page-footer] > div > div");
	const context = document.createElement("canvas").getContext("2d");
	if (!header || !footer || !context) throw new Error("Missing separator or color context");

	const border = (element: Element, edge: "Top" | "Bottom" = "Bottom") => {
		const { left, right } = element.getBoundingClientRect();
		const style = getComputedStyle(element);
		let opacity = 1;

		for (let node: Element | null = element; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity);

		context.clearRect(0, 0, 1, 1);
		context.fillStyle = style[`border${edge}Color`];
		context.fillRect(0, 0, 1, 1);

		return {
			left, right, opacity,
			width: style[`border${edge}Width`],
			style: style[`border${edge}Style`],
			rgba: Array.from(context.getImageData(0, 0, 1, 1).data),
		};
	};

	const sections = Array.from(document.querySelectorAll("main > section"), (section) => {
		const heading = section.querySelector("h2");
		if (!heading?.parentElement) throw new Error("Missing section heading");

		return { id: heading.id, line: border(heading.parentElement === section ? heading : heading.parentElement) };
	});

	const progress = Number(getComputedStyle(header).getPropertyValue("--scroll"));
	const lines = { header: border(header), footer: border(footer, "Top"), sections, progress };
	const probe = document.createElement("div");

	probe.style.cssText = "position: fixed; top: 0; left: 0; visibility: hidden; border-top: 1px solid";
	document.body.append(probe);

	try {
		return { ...lines, onePixel: getComputedStyle(probe).borderTopWidth };
	} finally {
		probe.remove();
	}
}

async function expectSeparators(page: Page, tone: number, top: number, phase: "expanded" | "fading" | "compact") {
	const header = page.locator("[data-page-header]");
	await page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), top);

	if (phase === "fading") await expect(header).not.toHaveCSS("--scroll", "0");
	else await expect(header).toHaveCSS("--scroll", phase === "expanded" ? "0" : "1");

	const lines = await page.evaluate(measureSeparators);
	expect(lines.sections).toHaveLength(6);

	const profile = lines.sections.find(({ id }) => id === "profile-title");
	if (!profile) throw new Error("Missing profile separator");

	const { left, right, width } = profile.line;

	expect(Number.parseFloat(width)).toBeGreaterThan(0);
	expect(width, "profile separator width").toBe(lines.onePixel);

	const geometry = { left, right, width, style: "solid", opacity: 1 };
	const expected = { ...geometry, rgba: [tone, tone, tone, 255] };

	for (const { id, line } of lines.sections) expect(line, id).toEqual(expected);

	expect(lines.footer, "footer").toEqual(expected);
	expect(lines.header).toMatchObject(geometry);

	const alpha = Number(lines.header.rgba[3]);

	if (phase === "expanded") expect(alpha).toBe(0);
	else if (phase === "compact") expect(lines.header).toEqual(expected);
	else {
		expect(alpha).toBeGreaterThan(0);
		expect(alpha).toBeLessThan(255);
		expect(alpha / 255).toBeCloseTo(lines.progress, 2);
	}
}

for (const locale of ["fr", "en", "de"])
	for (const colorScheme of ["light", "dark"] as const)
		// TEST FOR LOCALIZED SEPARATOR COLORS ACROSS SCROLL STATES
		test(`matches header and footer separators to all section headings including Proof Work in ${locale} (${colorScheme})`, async ({ page }) => {
			// ARRANGE - SELECT THE EXPECTED TONE, THEME AND LOCALE
			const tone = colorScheme === "dark" ? 163 : 115;

			await page.emulateMedia({ colorScheme });
			await page.goto(`/${locale}/`);

			for (const width of [320, 768, 1_280]) {
				// ACT - RESIZE THE PAGE
				await page.setViewportSize({ width, height: 844 });

				// ACT & ASSERT - SCROLL THROUGH HEADER STATES AND COMPARE THE DIVIDERS
				await expectSeparators(page, tone, 0, "expanded");
				await expectSeparators(page, tone, 48, "fading");
				await expectSeparators(page, tone, 480, "compact");
				await expectSeparators(page, tone, 0, "expanded");
			}
		});

// TEST FOR STABLE CONTENT DURING STICKY HEADER TRANSITIONS
test("keeps the content anchored while the sticky header collapses and expands", async ({ page }) => {
	// ARRANGE - LOAD EACH RESPONSIVE LAYOUT
	for (const width of [320, 390, 1_280]) {
		await page.setViewportSize({ width, height: 800 });
		await page.goto("/fr/");

		// ACT - SAMPLE CONTENT POSITIONS WHILE COLLAPSING AND EXPANDING
		const samples = await page.evaluate(async () => {
			const main = document.querySelector("main") as HTMLElement;
			const header = document.querySelector("header") as HTMLElement;
			const details = document.querySelector("[data-header-scroll-content]") as HTMLElement;
			const distance = details.offsetHeight + (innerWidth < 640 ? 0 : 56);
			const samples: { top: number; height: number; gap: number; details: number }[] = [];

			for (const progress of [0, 0.25, 0.5, 0.75, 1, 0.75, 0.5, 0.25, 0]) {
				scrollTo({ top: Math.round(progress * distance), behavior: "instant" });
				await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

				const content = main.getBoundingClientRect().top;
				const height = header.getBoundingClientRect().bottom;

				samples.push({ top: content + scrollY, height, gap: content - height, details: details.offsetHeight });
			}

			return samples;
		});

		// ASSERT - VERIFY THE READING ANCHOR STAYS FIXED
		expect(new Set(samples.map(({ top }) => top)).size).toBe(1);
		expect(samples.every(({ gap }) => gap >= 0)).toBe(true);
		expect(samples.slice(0, 4)).toEqual(samples.slice(5).reverse());
		expect(samples[4]?.details).toBe(0);
	}
});

// TEST FOR DESKTOP IDENTITY SCALING WITH SCROLL PROGRESS
test("morphs a single desktop identity in step with the scroll position", async ({ page }) => {
	// ARRANGE - LOCATE THE NAME, PORTRAIT AND ROLE
	await page.goto("/en/");

	const name = page.locator("[data-header-morph='name']");
	const avatar = page.locator("header img");
	const role = page.locator("[data-header-morph='role']");

	// ASSERT - REQUIRE ONE PORTRAIT
	await expect(avatar).toHaveCount(1);

	// ARRANGE - DEFINE SCROLL AND SCALE MEASUREMENTS
	const nameScale = () => name.evaluate((element) => Number(getComputedStyle(element).scale));
	const scrollToY = (top: number) => page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), top);

	// ACT - SCROLL PARTWAY THROUGH THE TRANSITION
	await scrollToY(80);

	// ASSERT - EXPECT AN INTERMEDIATE NAME SCALE
	await expect.poll(nameScale).toBeLessThan(1);
	expect(await nameScale()).toBeGreaterThan(2 / 3);

	// ACT - FULLY COLLAPSE THE DESKTOP HEADER
	await scrollToY(200);

	// ASSERT - VERIFY THE FINAL SCALE AND COMPACT ALIGNMENT
	await expect.poll(nameScale).toBeCloseTo(2 / 3);

	const photo = await avatar.boundingBox();
	const title = await name.boundingBox();
	const job = await role.boundingBox();
	if (!photo || !title || !job) throw new Error("Missing compact identity");

	expect(photo.width).toBe(40);
	expect(photo.height).toBe(40);
	expect(title.x).toBeGreaterThan(photo.x + photo.width);
	expect(job.x).toBeCloseTo(title.x);
	expect(job.y).toBeGreaterThanOrEqual(title.y + title.height - 1);

	// ACT - SCROLL BACK TO THE TOP
	await scrollToY(0);

	// ASSERT - RESTORE THE ORIGINAL NAME SCALE
	await expect.poll(nameScale).toBe(1);
});

// TEST FOR READING ANCHORS ACROSS LOCALE CHANGES AND BROWSER HISTORY
test("preserves the translated reading anchor and native history", async ({ page }) => {
	// ARRANGE - SET THE MOBILE VIEWPORT
	await page.setViewportSize({ width: 390, height: 844 });

	for (const id of ["ai-integration", "english", "mihos-lead-engineer", "privacy-contact-title"]) {
		// ARRANGE - OPEN THE FRENCH ROUTE AND RECORD ITS READING POSITION
		const path = id.startsWith("privacy") ? "privacy/" : "";
		await page.goto(`/fr/${path}`);

		const target = page.locator(`#${id}`);

		const start = await target.evaluate((block) => {
			scrollTo(0, block.getBoundingClientRect().top - 150);
			return scrollY;
		});

		// ACT - SWITCH TO GERMAN
		await page.locator('header a[hreflang="de"]').click();

		// ASSERT - KEEP THE SAME SECTION IN THE TRANSLATED URL
		await expect(page).toHaveURL(`/de/${path}#${id}`);
		await expect(target).toBeInViewport({ ratio: 1 });

		// ACT - NAVIGATE BACK
		await page.goBack();

		// ASSERT - RESTORE THE ORIGINAL SCROLL POSITION
		await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(start, 0);
	}
});
