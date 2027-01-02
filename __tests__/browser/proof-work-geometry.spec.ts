import { expect, type Page } from "@playwright/test";
import { test } from "./coverage";

type Direction = "previous" | "next";

function measureCarousel() {
	const find = (selector: string) => document.querySelector(selector) as HTMLElement;
	const bounds = (selector: string) => find(selector).getBoundingClientRect();
	const center = (rect: DOMRect) => rect.x + rect.width / 2;
	const section = bounds("[data-proof-work-carousel]");
	const reel = bounds(".reel");
	const player = bounds("video");
	const y = player.top + player.height / 2;

	const side = (direction: Direction) => {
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
			filter: getComputedStyle(image).filter,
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
			stroke: frame.boxShadow.includes("1px inset") && getComputedStyle(button, "::after").content === "none",
			hit: owns(outer + sign * 2) && owns(inner - sign * 2) && !owns(inner + sign * 2) && !owns(outer - sign * 2),
		};
	};

	return {
		player: player.width,
		fixed: [...document.querySelectorAll(".reel, .reel button[data-proof-work-direction], .reel svg, video, [data-proof-work-counter]")].map(
			(element) => element.getBoundingClientRect().toJSON(),
		),
		width: reel.width,
		centerError: Math.max(Math.abs(center(section) - center(reel)), Math.abs(center(reel) - center(player))),
		squareError: Math.abs(player.height - player.width),
		overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		previous: side("previous"),
		next: side("next"),
	};
}

async function settledGeometry(page: Page) {
	await page.waitForFunction(() => [...document.querySelectorAll(".reel picture")].every(
		(card) => card.getAnimations({ subtree: true }).length === 0,
	));

	return page.evaluate(measureCarousel);
}

function checkZoom(rest: ReturnType<typeof measureCarousel>, zoomed: ReturnType<typeof measureCarousel>, direction: Direction) {
	const opposite = direction === "previous" ? "next" : "previous";
	expect(zoomed.fixed).toEqual(rest.fixed);
	expect(zoomed.overflow).toBe(0);
	expect(zoomed[opposite]).toEqual(rest[opposite]);

	const side = zoomed[direction];
	expect(side.width).toBeCloseTo(rest[direction].width * 1.1, 1);
	expect(side.overlap).toBeCloseTo(rest[direction].overlap + rest[direction].width * 0.1, 1);
	expect(side.filter).toBe("grayscale(0.75) brightness(0.94)");
	expect(side.edgeError).toBeLessThan(0.1);
	expect(side.verticalError).toBeLessThan(0.1);
	expect(side.squareError).toBeLessThan(0.1);
	expect(side.borderError).toBeLessThan(0.1);
	expect(side.stroke).toBe(true);
	expect(side.hit).toBe(true);
}

async function checkGeometry(page: Page) {
	const player = page.locator("video");
	await expect(page.locator("[data-proof-work-active-card]")).not.toHaveAttribute("data-proof-work-preview");

	await player.evaluate(async (element) => {
		await new Promise(requestAnimationFrame);
		element.scrollIntoView({ block: "center", behavior: "instant" });
		await new Promise(requestAnimationFrame);
	});

	const result = await settledGeometry(page);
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

// TEST FOR PLAYER SIZE INDEPENDENT OF VIEWPORT HEIGHT
test("keeps Proof Work dimensions independent of viewport height", async ({ page }) => {
	// ARRANGE - BLOCK MEDIA REQUESTS AND OPEN THE ENGLISH PAGE
	await page.route("**/*.mp4", (route) => route.abort());
	await page.goto("/en/");

	for (const [width, target] of [[1440, 352], [568, 536 / 1.75]] as const) {
		// ACT - SET THE REFERENCE WIDTH AND HEIGHT
		await page.setViewportSize({ width, height: 1000 });

		// ASSERT - CHECK THE INITIAL PLAYER SIZE
		const initial = await checkGeometry(page);
		expect(initial.player).toBeCloseTo(target, 1);

		for (const height of [900, 800, 700, 600, 500, 400, 320]) {
			// ACT - CHANGE ONLY THE VIEWPORT HEIGHT
			await page.setViewportSize({ width, height });

			// ASSERT - PRESERVE THE PLAYER AND PREVIEW DIMENSIONS
			const current = await checkGeometry(page);
			expect(Math.abs(current.player - initial.player)).toBeLessThanOrEqual(1);
			expect(Math.abs(current.previous.width - initial.previous.width)).toBeLessThanOrEqual(1);
			expect(Math.abs(current.next.width - initial.next.width)).toBeLessThanOrEqual(1);
		}
	}
});

// TEST FOR HALF-HIDDEN PREVIEWS THROUGH RESIZING AND WRAPAROUND
test("keeps half of each Proof Work preview behind the player on resize and circular navigation", async ({ page }) => {
	// ARRANGE - LOAD THE FRENCH CAROUSEL AND CHOOSE VIEWPORT SIZES
	await page.route("**/*.mp4", (route) => route.abort());
	await page.goto("/fr/");

	const viewports = [
		[1440, 900], [1280, 680], [854, 480], [820, 1180],
		[641, 360], [640, 960], [639, 360],
		[602, 472], [390, 844], [320, 568],
	] as const;

	for (const [width, height] of viewports) {
		// ACT - RESIZE THE VIEWPORT
		await page.setViewportSize({ width, height });

		// ASSERT - CHECK THE PREVIEW OVERLAP AND ALIGNMENT
		await checkGeometry(page);
	}

	for (const [direction, label] of [["previous", "06/06"], ["next", "01/06"]] as const) {
		// ACT - NAVIGATE ACROSS THE END OF THE CAROUSEL
		await page.locator(`[data-proof-work-direction="${direction}"]`).click();
		await page.mouse.move(0, 0);

		// ASSERT - VERIFY THE WRAPPED COUNTER AND PREVIEW GEOMETRY
		await expect(page.locator("[data-proof-work-counter]")).toHaveText(label);

		await checkGeometry(page);
	}
});

for (const scale of [1, 1.25, 1.5, 1.75, 2])
	// INTEGRATION TESTS FOR PROOF WORK AT DIFFERENT DISPLAY SCALES
	test.describe(`Proof Work at ${scale * 100}% display scale`, () => {
		test.use({ deviceScaleFactor: scale, viewport: { width: Math.round(1064 / scale), height: Math.round(976 / scale) } });

		// TEST FOR ISOLATED PREVIEW ZOOM AT EACH DISPLAY SCALE
		test("zooms only the hovered preview and restores its original geometry on exit", async ({ page }) => {
			// ARRANGE - RECORD RESTING GEOMETRY WITHOUT DOWNLOADING CLIPS
			await page.route("**/*.mp4", (route) => route.abort());
			await page.goto("/en/");

			const rest = await checkGeometry(page);

			for (const direction of ["previous", "next"] as const) {
				// ACT - HOVER OVER ONE DIRECTION BUTTON
				await page.locator(`[data-proof-work-direction="${direction}"]`).hover();

				// ASSERT - ENLARGE ONLY THE HOVERED PREVIEW
				checkZoom(rest, await settledGeometry(page), direction);

				// ACT - MOVE THE POINTER OFF THE CAROUSEL
				await page.mouse.move(0, 0);

				// ASSERT - RESTORE ALL ORIGINAL DIMENSIONS
				expect(await settledGeometry(page)).toEqual(rest);
			}
		});
	});

// TEST FOR POINTER PRIORITY OVER KEYBOARD PREVIEW ZOOM
test("zooms Proof Work previews on keyboard focus and gives the pointer priority", async ({ page }) => {
	// ARRANGE - RECORD THE RESTING CAROUSEL AND LOCATE THE PLAYER
	await page.route("**/*.mp4", (route) => route.abort());
	await page.goto("/en/");

	const rest = await checkGeometry(page);
	const video = page.locator("video");

	for (const direction of ["previous", "next"] as const) {
		// ACT - TAB PAST NATIVE VIDEO CONTROLS TO THE PREVIEW
		await video.focus();

		for (let i = 0; i < 12 && await video.evaluate((element) => element === document.activeElement); i++)
			await page.keyboard.press(direction === "previous" ? "Shift+Tab" : "Tab");

		// ASSERT - CHECK KEYBOARD FOCUS AND PREVIEW ZOOM
		await expect(page.locator(`[data-proof-work-direction="${direction}"]`)).toBeFocused();

		checkZoom(rest, await settledGeometry(page), direction);

		// ACT - HOVER OVER THE OPPOSITE PREVIEW
		const opposite = direction === "previous" ? "next" : "previous";
		await page.locator(`[data-proof-work-direction="${opposite}"]`).hover();

		// ASSERT - TRANSFER ZOOM TO THE POINTER TARGET
		checkZoom(rest, await settledGeometry(page), opposite);

		// ACT - LEAVE THE CAROUSEL AND REFOCUS THE VIDEO
		await page.mouse.move(0, 0);
		await video.focus();

		// ASSERT - RESTORE THE RESTING GEOMETRY
		expect(await settledGeometry(page)).toEqual(rest);
	}
});

// TEST FOR BORDER ALIGNMENT DURING A MID-ZOOM CLICK
test("keeps the Proof Work border on the moving image when clicking mid-zoom", async ({ page }) => {
	// ARRANGE - PREPARE THE NEXT PREVIEW AND CONTROL ITS TRANSITION
	await page.route("**/*.mp4", (route) => route.abort());
	await page.goto("/en/");

	const rest = await checkGeometry(page);
	const image = page.locator("img[data-proof-work-preview=next]");

	await image.evaluate((img) => {
		const card = img.parentElement as HTMLElement;

		card.addEventListener("transitionstart", function holdZoom(event) {
			if (event.propertyName !== "--preview-zoom") return;

			card.removeEventListener("transitionstart", holdZoom);

			for (const animation of card.getAnimations()) {
				animation.pause();
				animation.currentTime = 100;
			}
		});
	});

	// ACT - HOVER AND WAIT FOR THE ZOOM TO START
	await page.locator("[data-proof-work-direction=next]").hover();

	await page.waitForFunction(() => document.getAnimations().some(
		(animation) => animation instanceof CSSTransition && animation.transitionProperty === "--preview-zoom" && animation.playState === "paused",
	));

	// ACT - CLICK MID-ZOOM AND SAMPLE THE MOVING IMAGE AND BORDER
	const { before, frames } = await image.evaluate((img) => {
		const card = img.parentElement as HTMLElement;
		const before = img.getBoundingClientRect().toJSON();

		document.querySelector<HTMLButtonElement>("[data-proof-work-direction=next]")?.click();

		const transitions = card.getAnimations();

		const frames = [0, 0.25, 0.5, 0.75, 1].map((progress) => {
			for (const transition of transitions) transition.currentTime = 270 * progress;

			const border = getComputedStyle(card, "::after");
			const offset = new DOMMatrix(border.transform);
			const box = card.getBoundingClientRect();

			return {
				image: img.getBoundingClientRect().toJSON(),
				x: box.x + offset.m41,
				y: box.y + offset.m42,
				width: Number.parseFloat(border.width),
				stroke: border.boxShadow,
			};
		});

		return { before, frames };
	});

	// ASSERT - CHECK THE STARTING ZOOM AND BORDER ALIGNMENT IN EVERY FRAME
	expect(before.width).toBeGreaterThan(rest.next.width);
	expect(before.width).toBeLessThan(rest.next.width * 1.1);
	expect(frames[0]?.image).toEqual(before);

	let width = 0;

	for (const frame of frames) {
		expect(frame.image.width).toBeGreaterThan(width);

		width = frame.image.width;
		expect(frame.width).toBeCloseTo(width, 1);
		expect(frame.x).toBeCloseTo(frame.image.x, 1);
		expect(frame.y).toBeCloseTo(frame.image.y, 1);
		expect(frame.stroke).toContain("1px inset");
	}

	// ASSERT - FINISH AT THE FULL PLAYER WIDTH
	expect(width).toBeCloseTo(rest.player, 1);
	await expect(page.locator("[data-proof-work-counter]")).toHaveText("02/06");
});

// TEST FOR STATIONARY PREVIEWS WITH REDUCED MOTION
test("keeps Proof Work previews at rest with reduced motion", async ({ page }) => {
	// ARRANGE - DISABLE MOTION AND RECORD THE INITIAL LAYOUT
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.route("**/*.mp4", (route) => route.abort());
	await page.goto("/de/");

	const rest = await checkGeometry(page);

	// ACT - HOVER OVER THE NEXT PREVIEW
	await page.locator("[data-proof-work-direction=next]").hover();

	// ASSERT - CHECK THE PREVIEW GEOMETRY WITHOUT ZOOM
	const hovered = await page.evaluate(measureCarousel);
	expect(hovered.next).toEqual({ ...rest.next, filter: "grayscale(0.75) brightness(0.94)" });
	expect(hovered.fixed).toEqual(rest.fixed);
});

// INTEGRATION TESTS FOR PROOF WORK TOUCH NAVIGATION
test.describe("Proof Work touch navigation", () => {
	test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

	// TEST FOR PREVIEW SIZE AFTER A TOUCH SELECTION
	test("does not leave a preview enlarged after a tap", async ({ page }) => {
		// ARRANGE - LOAD THE MOBILE CAROUSEL AND RECORD RESTING DIMENSIONS
		await page.route("**/*.mp4", (route) => route.abort());
		await page.goto("/fr/");

		const rest = await checkGeometry(page);

		// ACT - TAP THE NEXT PREVIEW
		await page.locator("[data-proof-work-direction=next]").tap();

		// ASSERT - VERIFY THE NEXT CLIP AND NORMAL PREVIEW SIZES
		await expect(page.locator("[data-proof-work-counter]")).toHaveText("02/06");

		const after = await settledGeometry(page);
		expect(after.next).toEqual(rest.next);
		expect(after.previous).toEqual(rest.previous);
	});
});
