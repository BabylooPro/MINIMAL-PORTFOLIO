import { expect } from "@playwright/test";
import { test } from "./coverage";

for (const [locale, suffix, prefix] of [["fr", "Stack", "Athlèt"], ["en", "neer", "Moun"], ["de", "nieur", "Bergs"]] as const) {
	for (const direction of ["forward", "backward"] as const) {
		test(`preserves a ${direction} selection across the header separator in ${locale}`, async ({ page, context, browserName }) => {
			const errors: string[] = [];
			page.on("pageerror", (error) => errors.push(error.message));
			await page.clock.install({ time: 0 });
			await page.clock.pauseAt(1_000);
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
			await page.setViewportSize({ width: 390, height: 844 });
			await page.goto(`/${locale}/`);
			const header = page.locator("[data-page-header]");
			const height = await header.evaluate((element) => element.getBoundingClientRect().height);
			await resize(1440);
			const points = await role.evaluate((element, lengths) => {
				return [...element.querySelectorAll("[data-role]")].map((item, index) => {
					const node = item.firstChild as Text;
					const offset = index ? lengths.to : node.length - lengths.from;
					const range = document.createRange();
					range.setStart(node, offset);
					range.setEnd(node, offset + 1);
					const rect = range.getBoundingClientRect();
					return { x: rect.left + 0.1, y: rect.top + rect.height / 2, offset };
				});
			}, { from: suffix.length, to: prefix.length });
			if (direction === "backward") points.reverse();
			const [start, end] = points;
			if (!start || !end) throw new Error("Missing header role");
			await page.mouse.move(start.x, start.y);
			await page.mouse.down();
			await page.mouse.move(end.x, end.y, { steps: 6 });
			await page.mouse.up();

			const original = await page.evaluateHandle(() => {
				const selection = getSelection() as Selection;
				return { anchor: selection.anchorNode, focus: selection.focusNode, direction: selection.direction };
			});
			const text = `${suffix} | ${prefix}`;
			for (const width of [1440, 390, 320, 639, 640, 641, 639, 1440, 390]) {
				await resize(width);
				await page.clock.fastForward(12_000);
				const state = await page.evaluate((initial) => {
					const selection = getSelection() as Selection;
					const role = document.querySelector("#role") as HTMLElement;
					const bounds = role.getBoundingClientRect();
					const boxes = [...selection.getRangeAt(0).getClientRects()].filter((rect) => rect.width);
					return {
						text: selection.toString(),
						same: selection.anchorNode === initial.anchor && selection.focusNode === initial.focus && selection.direction === initial.direction,
						offsets: [selection.anchorOffset, selection.focusOffset],
						overflow: document.documentElement.scrollWidth > innerWidth,
						overlap: [...document.querySelectorAll("header img, header h1, header [hreflang], [data-header-actions], #contacts")].some((element) => {
							const rect = element.getBoundingClientRect();
							return rect.left < bounds.right && rect.right > bounds.left && rect.top < bounds.bottom && rect.bottom > bounds.top;
						}),
						visible: [...role.children].every((child) => boxes.some((rect) =>
							rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1 &&
							document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) === child
						)),
					};
				}, original);
				expect(state, `${width}px`).toEqual({ text, same: true, offsets: [start.offset, end.offset], overflow: false, overlap: false, visible: true });
				await expect(visible).toHaveCount(2);
				await expect(role).toHaveCSS("opacity", "1");
			}
			if (browserName === "chromium") {
				await context.grantPermissions(["clipboard-read"]);
				await page.keyboard.press("ControlOrMeta+c");
				expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(text);
			}
			await page.mouse.click(2, 2);
			await resize(390);
			await expect(visible).toHaveCount(1);
			await expect(visible).toContainText(suffix);
			expect(await header.evaluate((element) => element.getBoundingClientRect().height)).toBe(height);
			await page.clock.runFor(8_150);
			await expect(visible).toContainText(prefix);
			expect(errors).toEqual([]);
		});
	}
}
