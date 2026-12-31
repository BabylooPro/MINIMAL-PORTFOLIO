import { expect, type Page } from "@playwright/test";
import { test } from "./coverage";

function measureCarousel() {
	const find = (selector: string) => document.querySelector(selector) as HTMLElement;
	const bounds = (selector: string) => find(selector).getBoundingClientRect();
	const center = (rect: DOMRect) => rect.x + rect.width / 2;
	const section = bounds("[data-proof-work-carousel]");
	const reel = bounds(".reel");
	const player = bounds("video");
	const y = player.top + player.height / 2;
	const side = (direction: "previous" | "next") => {
		const left = direction === "previous";
		const image = find(`img[data-proof-work-preview="${direction}"]`);
		const preview = image.getBoundingClientRect();
		const button = find(`[data-proof-work-direction="${direction}"]`);
		const hit = button.getBoundingClientRect();
		const overlap = left ? preview.right - player.left : player.right - preview.left;
		const outer = left ? preview.left : preview.right;
		const inner = left ? player.left : player.right;
		const sign = left ? 1 : -1;
		const owns = (x: number) => button.contains(document.elementFromPoint(x, y));
		const card = image.closest("picture") as HTMLElement;
		const box = card.getBoundingClientRect();
		const frame = getComputedStyle(card, "::after");
		const offset = new DOMMatrix(frame.transform);
		const borderError = Math.max(
			Math.abs(box.left + offset.m41 - preview.left),
			Math.abs(box.top + offset.m42 - preview.top),
			Math.abs(Number.parseFloat(frame.width) - preview.width),
			Math.abs(Number.parseFloat(frame.height) - preview.height),
		);
		return {
			width: preview.width,
			edgeError: Math.abs(outer - (left ? section.left : section.right)),
			overlap,
			overlapError: Math.abs(overlap - preview.width / 2),
			verticalError: Math.abs(preview.top + preview.height / 2 - y),
			squareError: Math.abs(preview.width - preview.height),
			buttonError: Math.max(
				Math.abs((left ? hit.left : hit.right) - outer), Math.abs((left ? hit.right : hit.left) - inner),
				Math.abs(hit.top - preview.top), Math.abs(hit.bottom - preview.bottom),
			),
			borderError,
			stroke: frame.boxShadow.includes("inset") && getComputedStyle(button, "::after").content === "none",
			hit: owns(outer + sign * 2) && owns(inner - sign * 2) && !owns(inner + sign * 2) && !owns(outer - sign * 2),
		};
	};
	return {
		player: player.width,
		width: reel.width,
		centerError: Math.max(Math.abs(center(section) - center(reel)), Math.abs(center(reel) - center(player))),
		squareError: Math.abs(player.height - player.width),
		overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		previous: side("previous"),
		next: side("next"),
	};
}

async function checkGeometry(page: Page) {
	const player = page.locator("video");
	await expect(page.locator("[data-proof-work-active-card]")).not.toHaveAttribute("data-proof-work-preview");
	await player.evaluate(async (element) => {
		await new Promise(requestAnimationFrame);
		element.scrollIntoView({ block: "center", behavior: "instant" });
		await new Promise(requestAnimationFrame);
	});
	const result = await page.evaluate(measureCarousel);
	expect(result.centerError).toBeLessThanOrEqual(1);
	expect(result.squareError).toBeLessThanOrEqual(1);
	expect(result.overflow).toBe(0);
	expect(Math.abs(result.previous.overlap - result.next.overlap)).toBeLessThanOrEqual(1);
	const ratio = await page.evaluate(() => matchMedia("(min-width: 40rem)").matches ? 256 / 352 : 0.75);
	for (const side of [result.previous, result.next]) {
		expect(side.edgeError).toBeLessThan(0.1);
		expect(Math.abs(side.width - result.player * ratio)).toBeLessThanOrEqual(1);
		expect(Math.abs(result.width - result.player - side.width)).toBeLessThanOrEqual(1);
		expect(side.overlapError).toBeLessThanOrEqual(1);
		expect(side.verticalError).toBeLessThanOrEqual(1);
		expect(side.squareError).toBeLessThanOrEqual(1);
		expect(side.buttonError).toBeLessThanOrEqual(1);
		expect(side.borderError).toBeLessThanOrEqual(1);
		expect(side.stroke).toBe(true);
		expect(side.hit, JSON.stringify({ viewport: page.viewportSize(), side })).toBe(true);
	}
	return result;
}

test("keeps Proof Work dimensions independent of viewport height", async ({ page }) => {
	await page.route("**/*.mp4", (route) => route.abort());
	await page.goto("/en/");
	for (const [width, target] of [[1440, 352], [568, 536 / 1.75]] as const) {
		await page.setViewportSize({ width, height: 1000 });
		const initial = await checkGeometry(page);
		expect(initial.player).toBeCloseTo(target, 1);
		for (const height of [900, 800, 700, 600, 500, 400, 320]) {
			await page.setViewportSize({ width, height });
			const current = await checkGeometry(page);
			expect(Math.abs(current.player - initial.player)).toBeLessThanOrEqual(1);
			expect(Math.abs(current.previous.width - initial.previous.width)).toBeLessThanOrEqual(1);
			expect(Math.abs(current.next.width - initial.next.width)).toBeLessThanOrEqual(1);
		}
	}
});

test("keeps half of each Proof Work preview behind the player on resize and circular navigation", async ({ page }) => {
	await page.route("**/*.mp4", (route) => route.abort());
	await page.goto("/fr/");
	for (const [width, height] of [[1440, 900], [1280, 680], [854, 480], [820, 1180], [641, 360], [640, 960], [639, 360], [602, 472], [390, 844], [320, 568]] as const) {
		await page.setViewportSize({ width, height });
		await checkGeometry(page);
	}
	for (const [direction, label] of [["previous", "06/06"], ["next", "01/06"]] as const) {
		await page.locator(`[data-proof-work-direction="${direction}"]`).click();
		await expect(page.locator("[data-proof-work-counter]")).toHaveText(label);
		await checkGeometry(page);
	}
});
