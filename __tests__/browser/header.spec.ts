import { expect, type Page } from "@playwright/test";
import { test } from "./coverage";

test.describe("contact tooltips", () => {
	test.use({ viewport: { width: 320, height: 568 } });

	test.beforeEach(async ({ page }) => {
		await page.addInitScript(() => {
			// INSPECT THE NATIVE ACTION AFTER THE HEADER HANDLER, THEN KEEP EXTERNAL APPS CLOSED IN CI
			window.addEventListener("click", (event) => {
				const link = (event.target as Element).closest("a");
				if (!link?.querySelector("output")) return;
				if (!event.defaultPrevented) link.dataset.activation = link.href;
				event.preventDefault();
			});
		});
	});

	for (const [language, cv, copied] of [
		["fr", "Télécharger le CV", "Copié"],
		["en", "Download CV", "Copied"],
		["de", "Lebenslauf herunterladen", "Kopiert"],
	] as const) {
		test(`copies both contact formats on click and Enter in ${language}`, async ({ page }) => {
			await page.goto(`/${language}/`);
			const writes: string[] = [];
			await page.exposeFunction("recordCopy", (value: string) => writes.push(value));
			await page.evaluate(() => {
				Object.defineProperty(navigator, "clipboard", { value: { writeText: Reflect.get(window, "recordCopy") } });
			});
			await expect(page.locator('[data-contact="cv"] svg')).toHaveCount(0);
			await expect(page.locator('[data-contact="cv"]')).toHaveText(cv);
			const expected: string[] = [];
			for (const compact of [false, true]) {
				if (compact) {
					await page.evaluate(() => scrollTo(0, 420));
					await expect(page.locator("#cv svg")).toBeVisible();
				}
				for (const [id, href] of [["email", "mailto:maxremy.dev@gmail.com"], ["phone", "tel:+41798730605"]] as const) {
					const link = page.locator(compact ? `#${id}` : `[data-contact="${id}"]`);
					await expect(link).toHaveAttribute("href", href);
					if (id === "phone") {
						await link.press("Enter");
						await expect(link).toBeFocused();
					} else await link.click();
					await expect(link).toHaveAttribute("data-activation", href);
					const feedback = link.getByRole("status");
					await expect(feedback).toHaveText(copied);
					await expect(feedback).toBeInViewport({ ratio: 1 });
					await expect(feedback).toHaveCSS("pointer-events", "none");
					await expect(page.locator("header output:not(:empty)")).toHaveCount(1);
					expected.push(new URL(href).pathname);
					expect(writes).toEqual(expected);
				}
			}
		});
	}

	test("ignores secondary clicks, link drags and native selections", async ({ page }) => {
		await page.goto("/en/");
		await page.evaluate(() => {
			Object.defineProperty(navigator, "clipboard", { value: {
				async writeText() { document.body.dataset.copied = "true" },
			} });
		});
		const email = page.locator('[data-contact="email"]');
		const title = page.locator("h1");
		await email.click({ button: "right" });
		await email.dragTo(title);
		await title.dblclick();
		const selected = await page.evaluate(() => getSelection()?.toString());
		expect(selected?.trim()).toBeTruthy();
		await email.dispatchEvent("click");
		expect(await page.evaluate(() => getSelection()?.toString())).toBe(selected);
		await expect(page.locator("body")).not.toHaveAttribute("data-copied");
		await expect(email.locator("output")).toBeEmpty();
	});

	test("confirms only successful copies and restarts the confirmation delay", async ({ page }) => {
		await page.goto("/fr/");
		await page.clock.install({ time: 0 });
		await page.clock.pauseAt(1000);
		const email = page.locator('[data-contact="email"]');
		const phone = page.locator('[data-contact="phone"]');
		const visible = page.locator("header output:not(:empty)");
		await page.evaluate(() => {
			Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
		});
		await email.click();
		await expect(email).toHaveAttribute("data-activation", /^mailto:/);
		await expect(visible).toHaveCount(0);
		await page.evaluate(() => {
			let denied = true;
			Object.defineProperty(navigator, "clipboard", { value: {
				async writeText() {
					if (!denied) return;
					denied = false;
					throw new DOMException("Denied", "NotAllowedError");
				},
			} });
		});
		await phone.click();
		await expect(phone).toHaveAttribute("data-activation", /^tel:/);
		await expect(visible).toHaveCount(0);
		await email.click();
		await page.clock.runFor(1000);
		await expect(email.locator("output")).toHaveText("Copié");
		await phone.click();
		await page.clock.runFor(1499);
		await expect(visible).toHaveText("Copié");
		await expect(email.locator("output")).toBeEmpty();
		await page.clock.runFor(1);
		await expect(visible).toHaveCount(0);
	});
});

test("returns focus to the header only for an unmodified back-to-top click", async ({ page }) => {
	await page.goto("/en/");
	const link = page.locator("[data-back-to-top]");
	await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
	await expect(link).toBeVisible();
	await link.click({ modifiers: ["Control"] });
	await expect(link).toBeVisible();
	expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);

	await link.click();
	await expect(page.locator("[data-page-top]")).toBeFocused();
	await expect(link).toBeHidden();
	await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
	await expect(page).toHaveURL(/\/en\/$/);
});

test("keeps contacts clickable and the profile clear when text grows without a resize", async ({ page, browserName }) => {
	const session = browserName === "chromium" ? await page.context().newCDPSession(page) : undefined;
	for (const width of [390, 820, 640]) {
		await page.setViewportSize({ width, height: 915 });
		await page.goto("/fr/");
		await expect(page.locator("#contacts")).toHaveAttribute("style", /height/);
		await expect(page.locator("#contacts [data-contact]")).toHaveCount(3);

		for (const size of width === 640 && session ? [200, 100] : [120, 150, 100]) {
			if (width === 640 && session) {
				// CHANGING THE BROWSER DEFAULT ALSO SCALES REM MEDIA QUERIES
				const standard = 16 * size / 100;
				await session.send("Page.setFontSizes", { fontSizes: { standard } });
				await expect(page.locator("html")).toHaveCSS("font-size", `${standard}px`);
			} else {
				await page.evaluate((value) => { document.documentElement.style.fontSize = `${value}%` }, size);
			}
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

test("restores fresh mobile header geometry after resizing and repeated scroll cycles", async ({ page }) => {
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
		const viewport = { width, height: 812 };
		await page.setViewportSize(viewport);
		await page.goto("/fr/");
		await expect(page.locator("#contacts")).toHaveAttribute("style", /height/);
		const fresh = await measure();
		expect(fresh.gap).toBe(24);
		await page.setViewportSize({ ...viewport, width: 320 });
		await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
		await page.setViewportSize(viewport);
		await expect.poll(measure).toEqual(fresh);
		await page.setViewportSize({ ...viewport, width: 320 });
		const sport = page.locator('[data-mobile-role-rotator] [data-role][hidden="until-found"]');
		await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
		await sport.dispatchEvent("beforematch", { bubbles: true });
		await expect(page.locator("span[data-role]:not([hidden])")).toHaveText("Athlète de montagne");
		await page.setViewportSize(viewport);
		await expect.poll(measure).toEqual(fresh);
		for (let cycle = 0; cycle < 3; cycle++) {
			await page.evaluate(() => scrollTo({ top: 420, behavior: "instant" }));
			await expect(page.locator("#contacts")).toHaveCSS("height", "0px");
			await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
			await expect.poll(measure).toEqual(fresh);
		}
	}
	expect(errors).toEqual([]);
});

test("recalculates the contact rows across the desktop breakpoint while scrolling", async ({ page }) => {
	await page.setViewportSize({ width: 639, height: 800 });
	await page.goto("/fr/");
	const details = page.locator("#contacts");
	for (const width of [639, 640, 639]) {
		await page.setViewportSize({ width, height: 800 });
		await expect(page.locator("[data-mobile-role-rotator] [data-role]:not([hidden])")).toHaveCount(width >= 640 ? 2 : 1);
		await page.evaluate(() => scrollTo({ top: 250, behavior: "instant" }));
		await expect(details).toHaveCSS("height", "0px");
		await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
		await expect(details.locator("[hidden]")).toHaveCount(0);
		await expect.poll(() => details.evaluate((element) => {
			const row = element.lastElementChild as HTMLElement;
			const contacts = element.children[1] as HTMLElement;
			return row.getBoundingClientRect().top === contacts.getBoundingClientRect().top;
		})).toBe(width >= 640);
	}
});

test("restores the compact mobile header after printing", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/en/");
	const details = page.locator("[data-header-scroll-content]");
	await page.evaluate(() => scrollTo({ top: 200, behavior: "instant" }));
	await expect(details).toHaveCSS("height", "0px");

	await page.evaluate(() => dispatchEvent(new Event("beforeprint")));
	await expect(details.locator("[hidden]")).toHaveCount(0);
	await expect(details).not.toHaveCSS("height", "0px");
	await page.evaluate(() => dispatchEvent(new Event("afterprint")));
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

for (const locale of ["fr", "en", "de"]) {
	for (const colorScheme of ["light", "dark"] as const) {
		test(`matches header and footer separators to all section headings including Proof Work in ${locale} (${colorScheme})`, async ({ page }) => {
			const tone = colorScheme === "dark" ? 163 : 115;
			await page.emulateMedia({ colorScheme });
			await page.goto(`/${locale}/`);
			for (const width of [320, 768, 1_280]) {
				await page.setViewportSize({ width, height: 844 });
				await expectSeparators(page, tone, 0, "expanded");
				await expectSeparators(page, tone, 48, "fading");
				await expectSeparators(page, tone, 480, "compact");
				await expectSeparators(page, tone, 0, "expanded");
			}
		});
	}
}

test("keeps the content anchored while the sticky header collapses and expands", async ({ page }) => {
	for (const width of [320, 390, 1_280]) {
		await page.setViewportSize({ width, height: 800 });
		await page.goto("/fr/");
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
		expect(new Set(samples.map(({ top }) => top)).size).toBe(1);
		expect(samples.every(({ gap }) => gap >= 0)).toBe(true);
		expect(samples.slice(0, 4)).toEqual(samples.slice(5).reverse());
		expect(samples[4]?.details).toBe(0);
	}
});

test("cycles mobile roles without changing height and cancels a fade for reduced motion", async ({ page }) => {
	await page.clock.install({ time: 0 });
	await page.clock.pauseAt(1_000);
	await page.setViewportSize({ width: 320, height: 844 });
	await page.goto("/en/");
	const rotator = page.locator("[data-mobile-role-rotator]");
	const current = rotator.locator("span[data-role]:not([hidden])");
	const height = await rotator.evaluate((element) => element.getBoundingClientRect().height);
	for (const [role, duration] of [["FullStack Software Engineer", 8_000], ["Mountain Athlete", 3_000]] as const) {
		await expect(current).toHaveText(role);
		expect(await rotator.evaluate((element) => element.getBoundingClientRect().height)).toBe(height);
		await page.clock.fastForward(duration - 1);
		await expect(rotator).not.toHaveAttribute("data-role-fading");
		await page.clock.fastForward(1);
		await expect(rotator).toHaveAttribute("data-role-fading", "");
		await page.clock.fastForward(100);
	}

	await page.clock.fastForward(8_000);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect(rotator).not.toHaveAttribute("data-role-fading");
	await page.clock.fastForward(12_000);
	await expect(current).toHaveText("FullStack Software Engineer");
});

for (const [locale, profession, sport] of [
	["fr", "Ingénieur", "Athlète"],
	["en", "FullStack", "Mountain"],
	["de", "FullStack", "Bergsportler"],
] as const) {
	test(`selects the visible mobile role through the reserved grid area in ${locale}`, async ({ page }) => {
		await page.clock.install({ time: 0 });
		await page.clock.pauseAt(1_000);
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto(`/${locale}/`);
		const rotator = page.locator("[data-mobile-role-rotator]");
		const visible = rotator.locator("[data-role]:not([hidden])");
		const height = await rotator.evaluate((element) => element.getBoundingClientRect().height);
		const selection = () => page.evaluate(() => getSelection()?.toString().trim());

		for (const [word, duration] of [[profession, 8_000], [sport, 3_000]] as const) {
			await expect(visible).toContainText(word);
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
			expect.soft(line.hits.filter(Boolean)).toHaveLength(9);
			await page.mouse.dblclick(line.x + 5, line.y);
			expect.soft(await selection()).toBe(word);
			await page.mouse.click(2, 2);
			await page.clock.runFor(50);
			expect(await selection()).toBe("");
			await page.mouse.move(line.x + 1, line.y);
			await page.mouse.down();
			await page.mouse.move(line.endX - 1, line.endY, { steps: 8 });
			await page.mouse.up();
			expect(await selection()).toBe(line.title);
			await page.clock.runFor(50);
			await page.clock.fastForward(duration + 150);
			await expect(visible).toContainText(word);
			expect(await selection()).toBe(line.title);
			expect(await rotator.evaluate((element) => element.getBoundingClientRect().height)).toBe(height);
			await Promise.all([
				page.evaluate(() => new Promise<void>((resolve) => {
					document.addEventListener("selectionchange", () => resolve(), { once: true });
				})),
				page.mouse.click(2, 2),
			]);
			await page.clock.runFor(duration + 150);
		}
		await expect(visible).toContainText(profession);
	});

	test(`keeps both header roles selected across viewport changes in ${locale}`, async ({ page, context, browserName }) => {
		const errors: string[] = [];
		page.on("pageerror", (error) => errors.push(error.message));
		await page.clock.install({ time: 0 });
		await page.clock.pauseAt(1_000);
		await page.setViewportSize({ width: 1440, height: 844 });
		await page.goto(`/${locale}/`);
		const role = page.locator("#role");
		const visible = role.locator("[data-role]:not([hidden])");
		const resize = async (width: number) => {
			await page.setViewportSize({ width, height: 844 });
			await role.evaluate((element) => new Promise<void>((resolve) => {
				const observer = new ResizeObserver(() => {
					observer.disconnect();
					resolve();
				});
				observer.observe(element);
			}));
		};
		const geometry = () => page.evaluate(() => ["header", "#role", "#profile-title"].map((selector) => {
			const box = (document.querySelector(selector) as HTMLElement).getBoundingClientRect();
			return [box.x, box.y, box.width, box.height];
		}));
		const reference = new Map<number, number[][]>();
		for (const width of [320, 390, 639, 640, 1440]) {
			await resize(width);
			reference.set(width, await geometry());
		}

		for (const [word, duration, next] of [[sport, 3_000, profession], [profession, 8_000, sport]] as const) {
			await resize(1440);
			const target = visible.filter({ hasText: word });
			const box = await target.boundingBox();
			if (!box) throw new Error(word);
			const y = box.y + box.height / 2;
			const start = box.x + 1;
			const end = box.x + box.width - 1;
			await page.mouse.move(word === sport ? end : start, y);
			await page.mouse.down();
			await page.mouse.move(word === sport ? start : end, y, { steps: 6 });
			await page.mouse.up();
			const title = await target.textContent();
			const selection = () => page.evaluate(() => {
				const current = getSelection();
				return [current?.toString(), current?.anchorOffset, current?.focusOffset, current?.direction];
			});
			const original = await selection();
			expect(original[0]).toBe(title);
			for (const width of [390, 320, 390, 1440, 639, 640, 639]) {
				await resize(width);
				await page.clock.fastForward(12_000);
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
				await context.grantPermissions(["clipboard-read"]);
				await page.keyboard.press("ControlOrMeta+c");
				expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(title);
			}
			await Promise.all([
				page.evaluate(() => new Promise<void>((resolve) => {
					document.addEventListener("selectionchange", () => resolve(), { once: true });
				})),
				page.mouse.click(2, 2),
			]);
			await page.clock.runFor(duration + 150);
			await expect(visible).toContainText(next);
		}
		await resize(1440);
		await page.keyboard.press("ControlOrMeta+a");
		expect(await page.evaluate(() => getSelection()?.toString())).toContain((await visible.allTextContents()).join(" | "));
		expect(errors).toEqual([]);
	});
}

test("keeps successive mobile role matches attached and searchable in forward order", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/fr/");
	const rotator = page.locator("[data-mobile-role-rotator]");
	const roles = rotator.locator("[data-role]");
	const height = await rotator.evaluate((element) => element.getBoundingClientRect().height);
	for (const title of ["Athlète de montagne", "Ingénieur Logiciel FullStack", "Athlète de montagne"]) {
		const match = roles.filter({ hasText: title });
		await expect(match).toHaveAttribute("hidden", "until-found");
		const attached = await match.evaluate((element) => {
			const parent = element.parentElement as HTMLElement;
			const observer = new MutationObserver(() => {});
			observer.observe(parent, { childList: true });
			element.dispatchEvent(new Event("beforematch", { bubbles: true }));
			const removed = observer.takeRecords().some((record) => [...record.removedNodes].includes(element));
			observer.disconnect();
			return !removed;
		});
		expect(attached).toBe(true);
		await expect(roles.first()).toHaveText(title);
		await expect(roles.first()).not.toHaveAttribute("hidden");
		await expect(roles.last()).toHaveAttribute("hidden", "until-found");
		await expect(roles.last()).toHaveCSS("content-visibility", "hidden");
		expect(await rotator.evaluate((element) => element.getBoundingClientRect().height)).toBe(height);
	}
	await page.setViewportSize({ width: 640, height: 844 });
	await expect(rotator).toHaveText("Ingénieur Logiciel FullStack | Athlète de montagne", { useInnerText: true });
});

for (const order of ["focus first", "selection first"] as const) {
	test(`keeps a scrolled mobile role match attached on search return with ${order}`, async ({ page }) => {
		await page.clock.install({ time: 0 });
		await page.clock.pauseAt(1_000);
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto("/de/");
		await page.evaluate(() => scrollTo({ top: 900, behavior: "instant" }));
		await page.clock.runFor(100);
		const sport = page.locator("#role [data-role]").filter({ hasText: "Bergsportler" });
		await sport.dispatchEvent("beforematch", { bubbles: true });
		if (order === "selection first") await sport.selectText();
		await page.evaluate(() => window.dispatchEvent(new FocusEvent("focus")));
		await page.clock.runFor(16);
		await expect(sport).not.toHaveAttribute("hidden");
		if (order === "focus first") await sport.selectText();
		await page.clock.runFor(3_100);
		expect(await sport.evaluate((role) => {
			const selection = getSelection();
			return [scrollY > 0, role.hasAttribute("hidden"), role.contains(selection?.anchorNode ?? null), selection?.toString()];
		})).toEqual([true, false, true, "Bergsportler"]);
		await page.mouse.click(2, 2);
		await expect(sport).toHaveAttribute("hidden", "until-found");
	});
}

test("releases an unselected mobile role after search cancellation or replacement", async ({ page }) => {
	await page.clock.install({ time: 0 });
	await page.clock.pauseAt(1_000);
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
	await reveal();
	await page.clock.runFor(3_000);
	await expect(sport).toHaveAttribute("hidden", "until-found");
	await reveal();
	await job.dispatchEvent("beforematch", { bubbles: true });
	await job.selectText();
	await page.clock.runFor(3_100);
	expect(await page.evaluate(() => getSelection()?.toString())).toBe("FullStack Software Engineer");
	await expect(job).not.toHaveAttribute("hidden");
});

test("holds a selected mobile role past its deadline and resumes after deselection", async ({ page }) => {
	await page.clock.install({ time: 0 });
	await page.clock.pauseAt(1_000);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/en/");
	const rotator = page.locator("[data-mobile-role-rotator]");
	const visible = rotator.locator("[data-role]:not([hidden])");
	const selectionChange = () => page.evaluate(() => new Promise<void>((resolve) => {
		document.addEventListener("selectionchange", () => resolve(), { once: true });
	}));
	for (const [title, duration] of [["FullStack Software Engineer", 8_000], ["Mountain Athlete", 3_000]] as const) {
		await expect(visible).toHaveText(title);
		await Promise.all([selectionChange(), visible.selectText()]);
		await page.clock.fastForward(duration);
		await expect(rotator).not.toHaveAttribute("data-role-fading");
		await page.clock.fastForward(100);
		await expect(visible).toHaveText(title);
		expect(await page.evaluate(() => getSelection()?.toString())).toBe(title);
		await Promise.all([selectionChange(), page.mouse.click(2, 2)]);
		expect(await page.evaluate(() => getSelection()?.isCollapsed)).toBe(true);
		await page.clock.runFor(duration + 150);
	}
	await expect(visible).toHaveText("FullStack Software Engineer");
});

test("keeps the mobile profession static and the other role searchable with reduced motion", async ({ page }) => {
	await page.clock.install();
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/en/");
	await page.clock.fastForward(15_000);
	await expect(page.locator("span[data-role]:not([hidden])")).toHaveText("FullStack Software Engineer");
	await expect(page.locator('span[data-role][hidden="until-found"]')).toHaveText("Mountain Athlete");
});

test("morphs a single desktop identity in step with the scroll position", async ({ page }) => {
	await page.goto("/en/");
	const name = page.locator("[data-header-morph='name']");
	const avatar = page.locator("header img");
	const role = page.locator("[data-header-morph='role']");
	await expect(avatar).toHaveCount(1);
	const nameScale = () => name.evaluate((element) => Number(getComputedStyle(element).scale));
	const scrollToY = (top: number) => page.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), top);
	await scrollToY(80);
	await expect.poll(nameScale).toBeLessThan(1);
	expect(await nameScale()).toBeGreaterThan(2 / 3);
	await scrollToY(200);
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
	await scrollToY(0);
	await expect.poll(nameScale).toBe(1);
});

test("keeps each contact focused and on the same axis as its language", async ({ page }) => {
	for (const width of [320, 390, 1_280]) {
		await page.setViewportSize({ width, height: 844 });
		await page.goto("/fr/");
		const photo = await page.locator("header img").boundingBox();
		const languages = page.locator("header a[hreflang]");
		for (const [index, action] of ["cv", "email", "phone"].entries()) {
			const link = page.locator(`[data-contact="${action}"]`);
			const icon = page.locator(`#${action}`);
			await link.focus();
			await page.evaluate(() => scrollTo({ top: 250, behavior: "instant" }));
			await expect(icon).toBeFocused();
			expect(await icon.getAttribute("href")).toBe(await link.getAttribute("href"));
			const language = await languages.nth(index).boundingBox();
			const image = await icon.locator("svg").boundingBox();
			if (!language || !image || !photo) throw new Error("Missing header control");
			expect(language.x + language.width / 2).toBeCloseTo(image.x + image.width / 2);
			expect(language.height).toBe(20);
			expect(image.y).toBe(language.y + 24);
			if (width < 640) expect(image.y + image.height).toBe(photo.y + 40);
			await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
			await expect(link).toBeFocused();
		}
	}
});

test("keeps compact actions in tab order without moving the page", async ({ page, browserName }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/en/");
	await page.evaluate(() => scrollTo(0, 650));
	await expect(page.locator("#cv")).toBeVisible();
	await page.locator("header a[hreflang=de]").focus();

	for (const id of ["cv", "email", "phone"]) {
		const icon = page.locator(`#${id}`);
		if (browserName === "webkit") await icon.focus();
		else await page.keyboard.press("Tab");
		await expect(icon).toBeFocused();
		expect(await page.evaluate(() => scrollY)).toBe(650);
	}

	const arrow = page.locator("footer [data-back-to-top]");
	await arrow.focus();
	await page.keyboard.press("Enter");
	await expect(page.locator("[data-page-top]")).toBeFocused();
	await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test("reserves the footer arrow slot and reveals it only past the profile", async ({ page }) => {
	for (const width of [320, 390, 640, 768, 1_280]) {
		await page.setViewportSize({ width, height: 844 });
		await page.goto("/fr/");
		const arrow = page.locator("footer [data-back-to-top]");
		const positions = () => page.locator("footer, footer nav, footer fieldset").evaluateAll((items) => items.map((item) => item.getBoundingClientRect().toJSON()));
		const before = await positions();
		await page.evaluate(() => scrollTo({ top: 80, behavior: "instant" }));
		await expect(arrow).toBeHidden();
		const height = await page.evaluate(() => document.body.scrollHeight);
		await page.evaluate((bottom) => scrollTo({ top: bottom - innerHeight - 8, behavior: "instant" }), height);
		await expect(arrow).toBeVisible();
		await expect(arrow).toHaveAccessibleName("Retour en haut de page");
		const size = width < 640 ? "44px" : "36px";
		await expect(arrow).toHaveCSS("width", size);
		await expect(arrow).toHaveCSS("height", size);
		expect(await positions()).toEqual(before);
		await page.evaluate((bottom) => scrollTo({ top: bottom, behavior: "instant" }), height);
		expect(await positions()).toEqual(before);
		expect(await page.evaluate(() => document.body.scrollHeight)).toBe(height);
		const gap = await page.evaluate(() => (document.querySelector("footer") as HTMLElement).getBoundingClientRect().top
			- (document.querySelector("main > :last-child") as HTMLElement).getBoundingClientRect().bottom);
		expect(Math.abs(gap - 40)).toBeLessThan(1);
		await arrow.click();
		await expect(arrow).toBeHidden();
		await expect.poll(positions).toEqual(before);
	}
});

test("keeps language and theme options aligned when the selection changes", async ({ page }) => {
	await page.goto("/en/");

	const options = page.locator("header a[hreflang], footer button[data-theme-preference]");
	const positions = () => options.evaluateAll((elements) => elements.map((element) => {
		const { x, width } = element.getBoundingClientRect();
		return [x, width];
	}));
	const initial = await positions();

	for (const theme of ["light", "dark", "light"]) {
		await page.locator(`button[data-theme-preference="${theme}"]`).click();
		expect(await positions()).toEqual(initial);
	}

	for (const locale of ["fr", "de", "en"]) {
		await page.locator(`a[hreflang="${locale}"]`).click();
		await expect(page.locator("html")).toHaveAttribute("lang", locale);
		expect(await positions()).toEqual(initial);
	}
});

test("selects the system theme on load and follows changes until a manual override", async ({ page }) => {
	await page.emulateMedia({ colorScheme: "dark" });
	await page.goto("/en/");

	const buttons = page.locator("footer button[data-theme-preference]");
	const selected = page.locator("footer").getByRole("button", { pressed: true });
	const themeColor = page.locator("meta[data-theme-color]");
	await expect(buttons).toHaveCount(2);
	await expect(selected).toHaveAccessibleName("Dark");
	await expect(themeColor).toHaveAttribute("content", "#000000");

	await page.emulateMedia({ colorScheme: "light" });
	await expect(selected).toHaveAccessibleName("Light");
	await expect(themeColor).toHaveAttribute("content", "#ffffff");

	await page.getByRole("button", { name: "Dark" }).click();
	await page.reload();
	await expect(selected).toHaveAccessibleName("Dark");
	await page.emulateMedia({ colorScheme: "dark" });
	await page.emulateMedia({ colorScheme: "light" });
	await expect(selected).toHaveAccessibleName("Dark");

	await page.getByRole("button", { name: "Light" }).click();
	await expect(selected).toHaveAccessibleName("Light");
	expect(await page.evaluate(() => localStorage.getItem("theme-preference"))).toBeNull();
	await page.emulateMedia({ colorScheme: "dark" });
	await expect(selected).toHaveAccessibleName("Dark");
});

test("ignores an invalid saved theme and persists the next explicit choice", async ({ page }) => {
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("/de/");
	await page.evaluate(() => localStorage.setItem("theme-preference", "invalid"));
	await page.reload();
	const selected = page.locator("footer button[aria-pressed=true]");
	await expect(page.locator("html")).toHaveAttribute("data-theme-preference", "system");
	await expect(selected).toHaveAttribute("data-theme-preference", "light");
	await page.locator('button[data-theme-preference="dark"]').click();
	expect(await page.evaluate(() => localStorage.getItem("theme-preference"))).toBe("dark");
	await page.goto("/fr/");
	await expect(selected).toHaveAttribute("data-theme-preference", "dark");
	await expect(page.locator("meta[data-theme-color]")).toHaveAttribute("content", "#000000");
});

test("allows a session-only theme and a return to the system setting when storage is blocked", async ({ page }) => {
	await page.addInitScript(() => {
		Object.defineProperty(window, "localStorage", { get() { throw new DOMException("Storage blocked", "SecurityError") } });
	});
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("/en/");
	const root = page.locator("html");
	const dark = page.getByRole("button", { name: "Dark" });
	await dark.click();
	await expect(root).toHaveAttribute("data-theme", "dark");
	await expect(dark).toHaveAttribute("aria-pressed", "true");

	await page.getByRole("button", { name: "Light" }).click();
	await expect(root).not.toHaveAttribute("data-theme");
	await expect(root).toHaveAttribute("data-theme-preference", "system");
	await page.emulateMedia({ colorScheme: "dark" });
	await expect(dark).toHaveAttribute("aria-pressed", "true");
});

test("persists the theme and applies desktop and mobile header states", async ({ page }) => {
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("/en/");

	await page.getByRole("button", { name: "Dark" }).click();
	await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

	await page.reload();
	await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

	await page.evaluate(() => window.scrollTo(0, 200));
	await expect(page.locator("[data-page-header]")).toHaveCSS("--scroll", "1");
	await expect(page.locator("[data-header-scroll-content]")).toHaveCSS("height", "0px");

	await page.setViewportSize({ width: 390, height: 844 });
	await page.evaluate(() => window.scrollTo(0, 200));
	await expect(page.locator("[data-header-scroll-content]")).toHaveCSS("height", "0px");
});

test("keeps one accessible identity and pauses the mobile rotation away from the top", async ({ page }) => {
	await page.clock.install({ time: 0 });
	await page.clock.pauseAt(1_000);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/en/");
	await expect(page.locator("h1")).toHaveAccessibleName("Max Remy");
	const job = page.locator("span[data-role]:not([hidden])");
	await page.clock.fastForward(8_000);
	await page.clock.fastForward(100);
	await expect(job).toHaveText("Mountain Athlete");
	await page.evaluate(() => scrollTo(0, 800));
	await expect(page.locator("#contacts")).toHaveCSS("height", "0px");
	await page.clock.runFor(100);
	await expect(job).toHaveText("FullStack Software Engineer");
	await page.clock.fastForward(8_000);
	await expect(page.locator("[data-role-fading]")).toHaveCount(0);
	await page.evaluate(() => scrollTo(0, 0));
	await expect(page.locator("#contacts")).not.toHaveCSS("height", "0px");
	await page.clock.runFor(8_200);
	await expect(job).toHaveText("Mountain Athlete");
});

test("preserves the translated reading anchor and native history", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	for (const id of ["ai-integration", "english", "mihos-lead-engineer", "privacy-contact-title"]) {
		const path = id.startsWith("privacy") ? "privacy/" : "";
		await page.goto(`/fr/${path}`);
		const target = page.locator(`#${id}`);
		const start = await target.evaluate((block) => {
			scrollTo(0, block.getBoundingClientRect().top - 150);
			return scrollY;
		});
		await page.locator('header a[hreflang="de"]').click();
		await expect(page).toHaveURL(`/de/${path}#${id}`);
		await expect(target).toBeInViewport({ ratio: 1 });
		await page.goBack();
		await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(start, 0);
	}
});
