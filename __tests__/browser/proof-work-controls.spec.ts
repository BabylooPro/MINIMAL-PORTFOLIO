import { expect, type Page } from "@playwright/test";
import { closePage, openPage, test } from "./coverage";
import { mediaOrigin, proofWorkPlayer } from "./helpers";

async function revealCounter(page: Page) {
	const counter = page.locator("[data-proof-work-counter]");
	await counter.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));

	await expect.poll(() => counter.evaluate((element) => {
		const text = element.getBoundingClientRect();
		const footer = document.querySelector("footer") as HTMLElement;

		return text.bottom < footer.getBoundingClientRect().top &&
			document.elementFromPoint(text.x + text.width / 2, text.y + text.height / 2) === element;
	})).toBe(true);
}

// TEST FOR INITIAL SCROLL POSITION AND ACCESS TO THE PROOF WORK COUNTER
test("keeps the initial scroll position and lets visitors scroll to the Proof Work counter", async ({ page }) => {
	// ARRANGE - CHOOSE DESKTOP AND LAPTOP VIEWPORT SIZES
	const viewports = [
		[1280, 665], [1280, 680], [1280, 700], [1280, 720],
		[1180, 820], [1180, 836], [1440, 850], [1440, 900],
	] as const;

	for (const [width, height] of viewports) {
		// ACT - OPEN THE PORTFOLIO AT EACH SIZE
		await page.setViewportSize({ width, height });
		await page.goto("/fr/");

		// ASSERT - START AT THE TOP WITH THE FIRST CLIP SELECTED
		expect(await page.evaluate(() => scrollY)).toBe(0);
		await expect(page.locator("[data-proof-work-counter]")).toHaveText("01/06");

		// ACT & ASSERT - SCROLL THE COUNTER CLEAR OF BOTH STICKY BARS
		await revealCounter(page);
	}
});

// TEST FOR REACHABLE CONTROLS IN SHORT VIEWPORTS
test("keeps the Proof Work controls and counter reachable by scrolling past sticky bars", async ({ page }) => {
	// ARRANGE - LOAD THE GERMAN PAGE AT EACH SHORT VIEWPORT SIZE
	for (const [width, height] of [[568, 320], [667, 375], [932, 430], [1440, 400]] as const) {
		await page.setViewportSize({ width, height });
		await page.goto("/de/");

		// ACT - CENTER THE VIDEO IN THE VIEWPORT
		const video = page.locator("video");
		await video.evaluate((element) => element.scrollIntoView({ block: "center" }));

		// ASSERT - REQUIRE A COMPACT HEADER
		await expect(page.locator("[data-page-header]")).toHaveCSS("--scroll", "1");

		// ACT & ASSERT - VERIFY BOTH DIRECTION BUTTONS ACCEPT CLICKS
		for (const direction of ["previous", "next"]) await page.locator(`[data-proof-work-direction="${direction}"]`).click({ trial: true });

		// ACT & ASSERT - SCROLL UNTIL THE COUNTER IS UNOBSTRUCTED
		await revealCounter(page);

		// ACT - FOCUS THE VIDEO WITHOUT SCROLLING
		await video.evaluate((element) => element.focus({ preventScroll: true }));

		// ASSERT - CHECK NATIVE CONTROLS, PLAYER SIZE AND VISIBLE SPACE
		await expect(video).toHaveJSProperty("controls", true);

		const result = await video.evaluate((element) => {
			const bounds = (selector: string) => (document.querySelector(selector) as HTMLElement).getBoundingClientRect();
			const box = element.getBoundingClientRect();

			return {
				size: box.height,
				controlsGap: box.bottom - 64 - bounds("header").bottom,
				bottomGap: bounds("footer").top - bounds(".reel + p").bottom,
				playerHit: [12, box.width / 2, box.width - 12].every((x) => document.elementFromPoint(box.x + x, box.bottom - 12) === element),
			};
		});

		expect(result.size).toBeCloseTo(width === 568 ? (width - 32) / 1.75 : 352, 1);
		expect(result.controlsGap).toBeGreaterThanOrEqual(0);
		expect(result.bottomGap).toBeGreaterThanOrEqual(4);
		expect(result.playerHit).toBe(true);
	}
});

// TEST FOR CLIP NAVIGATION WITH REDUCED MOTION
test("updates the Proof Work carousel and exposes pause controls for reduced motion", async ({ page }) => {
	// ARRANGE - REQUEST REDUCED MOTION AND LOCATE THE PLAYER AND LOADER
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/en/");

	const { player, isPaused } = proofWorkPlayer(page);
	const transitionLoader = page.locator("[data-proof-work-transition-loader]");

	// ASSERT - CHECK NATIVE CONTROLS AND INITIAL PLAYER STYLING
	await expect(player).toHaveJSProperty("controls", true);
	await expect(player).toHaveAttribute("aria-label", "Timelapse 1");
	await expect(player.locator("source")).toHaveAttribute("src", `${mediaOrigin}/videos/timelapse/1.mp4`);
	await expect(player).toHaveCSS("color-scheme", "dark");
	await expect(transitionLoader.locator("span")).toHaveClass(/size-20/);

	// ACT - ADVANCE TO THE NEXT CLIP
	await page.locator('[data-proof-work-direction="next"]').click();

	// ASSERT - CHECK THE ANNOUNCEMENT, SOURCE, POSTER AND TRANSITION STATE
	await expect(player).toHaveAttribute("aria-label", "Timelapse 2");
	await expect(page.locator("[aria-live] > .sr-only")).toHaveText("Video 2 of 6");

	const hasTransition = await player.evaluate((video) => video.closest(".reel")
		?.getAnimations({ subtree: true })
		.some((animation) => animation instanceof CSSTransition));

	expect(hasTransition).toBe(false);
	await expect(player.locator("source")).toHaveAttribute("src", `${mediaOrigin}/videos/timelapse/2.mp4`);
	await expect(player).toHaveAttribute("poster", /\/videos\/timelapse\/previews\/2\.avif$/);
	await expect(page.locator("[data-proof-work-counter]")).toHaveText("02/06");

	await expect.poll(isPaused).toBe(false);
});

// TEST FOR HORIZONTAL CLIP SWIPES VERSUS NATIVE GESTURES
test("swipes Proof Work clips without hijacking scrolling, zooming or seeking", async ({ browser }) => {
	// ARRANGE - OPEN A TOUCH PAGE WITH THE FIRST CLIP SELECTED
	const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
	const page = await openPage(context);

	await page.goto("/en/");

	const player = page.locator("[data-proof-work-player]");
	const counter = page.locator("[data-proof-work-counter]");

	// ACT - BRING THE PLAYER INTO VIEW
	await player.scrollIntoViewIfNeeded();

	// ASSERT - REQUIRE NATIVE CONTROLS
	await expect(player).toHaveJSProperty("controls", true);

	// ARRANGE - LOCATE THE PLAYER CENTER AND CONTROL STRIP FOR SWIPES
	const box = await player.boundingBox();
	if (!box) throw new Error("The player must be visible.");

	const center = { identifier: 1, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 };
	const controls = { ...center, clientY: box.y + box.height - 20 };

	async function swipe(dx: number, dy: number, start = center, pinch = false) {
		const end = { identifier: 1, clientX: start.clientX + dx, clientY: start.clientY + dy };
		const touches = pinch ? [start, { ...start, identifier: 2, clientX: start.clientX + 40 }] : [start];

		await player.dispatchEvent("touchstart", { touches });
		await player.dispatchEvent("touchend", { changedTouches: [end] });
	}

	// ACT - TRY A DIAGONAL SWIPE, A PINCH AND A SEEK GESTURE
	await swipe(-60, 70);
	await swipe(-80, 0, center, true);
	await swipe(-80, 0, controls);

	// ASSERT - KEEP THE FIRST CLIP SELECTED
	await expect(counter).toHaveText("01/06");

	// ACT - SWIPE LEFT ON THE PLAYER
	await swipe(-80, 0);

	// ASSERT - ADVANCE ONE CLIP
	await expect(counter).toHaveText("02/06");

	// ACT - SWIPE RIGHT
	await swipe(80, 0);

	// ASSERT - RETURN TO THE FIRST CLIP
	await expect(counter).toHaveText("01/06");
	await closePage(page);
});

// TEST FOR TOUCH CONTROLS DURING AUTOPLAY
test("reveals Proof Work pause controls on tap while autoplaying on touch", async ({ browser }) => {
	// ARRANGE - OPEN A TOUCH CONTEXT AND LOCATE THE PLAYER
	const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
	const page = await openPage(context);

	await page.goto("/en/");

	const { player, isPaused } = proofWorkPlayer(page);

	// ACT - SCROLL THE VIDEO INTO VIEW
	await player.evaluate((element) => element.scrollIntoView({ block: "center" }));

	// ASSERT - CHECK TOUCH CAPABILITIES AND PLAYBACK WITHOUT CONTROLS
	expect(await page.evaluate(() => matchMedia("(min-width: 40rem) and (hover: hover) and (pointer: fine)").matches)).toBe(false);
	await expect(player).toHaveJSProperty("controls", false);

	await expect.poll(isPaused).toBe(false);

	// ACT - TAP THE PLAYING VIDEO
	await player.tap();

	// ASSERT - REVEAL THE NATIVE CONTROLS
	await expect(player).toHaveJSProperty("controls", true);

	await closePage(page);
});

// TEST FOR RESETTING TOUCH CONTROLS AFTER A CLIP CHANGE
test("hides Proof Work controls again once the visitor switches clips", async ({ browser }) => {
	// ARRANGE - OPEN THE CAROUSEL ON A TOUCH DEVICE
	const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 1_024, height: 768 } });
	const page = await openPage(context);

	await page.goto("/en/");

	const { player, isPaused } = proofWorkPlayer(page);

	// ACT - CENTER THE PLAYER
	await player.evaluate((element) => element.scrollIntoView({ block: "center" }));

	// ASSERT - WAIT FOR AUTOPLAY
	await expect.poll(isPaused, { timeout: 20_000 }).toBe(false);

	// ACT - TAP THE CURRENT CLIP
	await player.tap();

	// ASSERT - SHOW ITS CONTROLS
	await expect(player).toHaveJSProperty("controls", true);

	// ARRANGE - LOCATE THE NEXT PREVIEW TARGET
	const nextControl = page.locator('[data-proof-work-direction="next"]');
	const box = await nextControl.boundingBox();
	if (!box) throw new Error("The Proof Work next control must be laid out.");

	// ACT - TAP THE NEXT CLIP
	await page.touchscreen.tap(box.x + box.width - 20, box.y + box.height / 2);

	// ASSERT - ADVANCE THE COUNTER AND HIDE THE CONTROLS
	await expect(page.locator("[data-proof-work-counter]")).toHaveText("02/06");
	await expect(player).toHaveJSProperty("controls", false);

	// ACT - TAP THE NEW CLIP
	await player.tap();

	// ASSERT - REVEAL THE CONTROLS AGAIN
	await expect(player).toHaveJSProperty("controls", true);

	await closePage(page);
});

// TEST FOR RESETTING TOUCH CONTROLS AFTER SCROLLING AWAY
test("hides Proof Work controls again once the clip scrolls out of view", async ({ browser }) => {
	// ARRANGE - OPEN THE VIDEO IN A MOBILE TOUCH CONTEXT
	const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
	const page = await openPage(context);

	await page.goto("/en/");

	const { player, isPaused } = proofWorkPlayer(page);

	// ACT - SCROLL TO THE VIDEO
	await player.evaluate((element) => element.scrollIntoView({ block: "center" }));

	// ASSERT - WAIT FOR PLAYBACK
	await expect.poll(isPaused, { timeout: 20_000 }).toBe(false);

	// ACT - TAP THE PLAYER
	await player.tap();

	// ASSERT - SHOW NATIVE CONTROLS
	await expect(player).toHaveJSProperty("controls", true);

	// ACT - START PLAYBACK EXPLICITLY
	await player.evaluate(async (element) => { await (element as HTMLVideoElement).play() });

	// ASSERT - CONFIRM THE CLIP IS PLAYING
	await expect.poll(isPaused).toBe(false);

	// ACT - SCROLL TO THE PAGE BOTTOM
	await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));

	// ASSERT - HIDE CONTROLS OUTSIDE THE VIEWPORT
	await expect(player).toHaveJSProperty("controls", false);

	// ACT - BRING THE CLIP BACK INTO VIEW
	await player.evaluate((element) => element.scrollIntoView({ block: "center" }));

	// ASSERT - RESUME PLAYBACK WITHOUT CONTROLS
	await expect.poll(isPaused, { timeout: 20_000 }).toBe(false);
	await expect(player).toHaveJSProperty("controls", false);

	// ACT - CANCEL A TOUCH BEFORE RELEASE
	await player.evaluate((element) => {
		const options = { bubbles: true, cancelable: true, pointerType: "touch", pointerId: 1 };
		element.dispatchEvent(new PointerEvent("pointerenter", options));
		element.dispatchEvent(new PointerEvent("pointerdown", options));
		element.dispatchEvent(new PointerEvent("pointercancel", options));
	});

	// ASSERT - KEEP THE CONTROLS HIDDEN
	await expect(player).toHaveJSProperty("controls", false);

	// ACT - RELEASE THE TOUCH POINTER
	await player.evaluate((element) => {
		element.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, cancelable: true, pointerType: "touch", pointerId: 1 }));
	});

	// ASSERT - SHOW THE CONTROLS
	await expect(player).toHaveJSProperty("controls", true);

	await closePage(page);
});

// TEST FOR A VISITOR PAUSE THROUGH NATIVE VIDEO CONTROLS
test("keeps a Proof Work clip paused when the visitor uses the native pause control", async ({ browser }) => {
	// ARRANGE - OPEN A TOUCH PAGE AND LOCATE THE PLAYER
	const context = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } });
	const page = await openPage(context);

	await page.goto("/en/");

	const { player, isPaused } = proofWorkPlayer(page);

	// ACT - BRING THE CLIP INTO VIEW
	await player.evaluate((element) => element.scrollIntoView({ block: "center" }));

	// ASSERT - CONFIRM AUTOPLAY
	await expect.poll(isPaused, { timeout: 20_000 }).toBe(false);

	// ARRANGE - INSTALL A CLOCK FOR THE PAUSE INTERVAL
	await page.clock.install();

	// ACT - TAP THE PLAYING CLIP
	await player.tap();

	// ASSERT - EXPOSE THE NATIVE CONTROLS
	await expect(player).toHaveJSProperty("controls", true);

	// ACT - PAUSE THE VIDEO AND ADVANCE TIME
	await player.evaluate((element) => {
		const video = element as HTMLVideoElement;
		video.pause();
		video.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, cancelable: true, pointerType: "touch", pointerId: 1 }));
	});

	await page.clock.fastForward(900);

	// ASSERT - KEEP THE CLIP PAUSED
	await expect.poll(isPaused).toBe(true);

	await closePage(page);
});

// TEST FOR KEYBOARD NAVIGATION WITHOUT INTERCEPTING PLAYER SHORTCUTS
test("navigates Proof Work in both directions while reserving player keys and browser shortcuts", async ({ page }) => {
	// ARRANGE - START PLAYBACK AND LOCATE BOTH DIRECTION BUTTONS
	await page.goto("/fr/");

	const { player, settle } = proofWorkPlayer(page);
	await settle();

	const counter = page.locator("[data-proof-work-counter]");
	const previous = page.locator('[data-proof-work-direction="previous"]');
	const next = page.locator('[data-proof-work-direction="next"]');

	// ASSERT - START ON THE FIRST CLIP
	await expect(counter).toHaveText("01/06");

	// ACT - MOVE LEFT FROM THE PREVIOUS BUTTON
	await previous.focus();
	await page.keyboard.press("ArrowLeft");

	// ASSERT - WRAP TO THE FINAL CLIP
	await expect(counter).toHaveText("06/06");
	await expect(page.locator("[aria-live] > .sr-only")).toHaveText("Vidéo 6 sur 6");
	await expect(player.locator("source")).toHaveAttribute("src", /6\.mp4$/);

	// ACT - MOVE RIGHT
	await page.keyboard.press("ArrowRight");

	// ASSERT - WRAP BACK TO THE FIRST CLIP
	await expect(counter).toHaveText("01/06");

	// ACT - TRY RESERVED KEYS BEFORE CLICKING NEXT
	await page.keyboard.press("Shift+ArrowLeft");
	await player.focus();
	await page.keyboard.press("ArrowRight");
	await next.click();

	// ASSERT - ADVANCE EXACTLY ONE CLIP
	await expect(counter).toHaveText("02/06");
	await expect(player).toHaveJSProperty("paused", false);
});

// TEST FOR RAPID CHANGES IN CAROUSEL DIRECTION
test("keeps Proof Work aligned through rapid direction changes", async ({ page }) => {
	// ARRANGE - OPEN THE DESKTOP CAROUSEL IN GERMAN
	await page.setViewportSize({ width: 1280, height: 950 });
	await page.goto("/de/");

	const player = page.locator("[data-proof-work-player]");

	// ASSERT - CONFIRM THE FIRST CLIP IS PLAYING
	await expect(player).toHaveJSProperty("paused", false);

	// ARRANGE - RECORD THE BOUNDS AND CHOOSE A NAVIGATION SEQUENCE
	const carousel = page.locator("[data-proof-work-carousel]");
	const bounds = await carousel.boundingBox();
	const sequence = ["next", "next", "previous", "next", "next"];

	// ACT - DISPATCH THE CLICKS WITHOUT WAITING FOR TRANSITIONS
	for (const direction of sequence) await carousel.locator(`[data-proof-work-direction="${direction}"]`).dispatchEvent("click");

	// ASSERT - VERIFY THE FINAL CLIP, ADJACENT PREVIEWS AND STABLE BOUNDS
	await expect(carousel.locator("[data-proof-work-counter]")).toHaveText("04/06");
	await expect(carousel.locator("[aria-live] > .sr-only")).toHaveText("Video 4 von 6");
	await expect(player).toHaveJSProperty("paused", false);
	await expect(carousel.locator("video")).toHaveCount(1);
	await expect(carousel.locator('img[data-proof-work-preview="previous"]')).toHaveAttribute("src", /3\.avif$/);
	await expect(carousel.locator('img[data-proof-work-preview="next"]')).toHaveAttribute("src", /5\.avif$/);
	expect(await carousel.boundingBox()).toEqual(bounds);
});

// TEST FOR A PLAYER BORDER THAT KEEPS CONTROLS CLICKABLE
test("keeps the Proof Work border above native controls without intercepting clicks", async ({ page }) => {
	// ARRANGE - OPEN THE DESKTOP PLAYER
	await page.setViewportSize({ width: 1280, height: 950 });
	await page.goto("/en/");

	const player = page.locator("[data-proof-work-player]");

	// ACT - HOVER OVER THE VIDEO
	await player.hover();

	// ASSERT - SHOW NATIVE CONTROLS
	await expect(player).toHaveJSProperty("controls", true);

	// ACT - INSPECT THE BORDER AND POINTER TARGET
	const frame = await player.evaluate((video) => {
		const card = video.parentElement as HTMLElement;
		const border = getComputedStyle(card, "::after");

		return {
			width: border.borderWidth,
			color: border.borderColor,
			pointerEvents: border.pointerEvents,
			layer: Number(border.zIndex),
		};
	});

	// ASSERT - VERIFY A THIN OVERLAY THAT LETS CLICKS THROUGH
	expect(frame.width).toBe("1px");
	expect(frame.color).not.toBe("transparent");
	expect(frame.pointerEvents).toBe("none");
	expect(frame.layer).toBeGreaterThan(0);
});

// TEST FOR CAROUSEL WIDTH NEAR THE DESKTOP BREAKPOINT
test("keeps Proof Work at its target width across the 640px breakpoint and on laptops", async ({ page }) => {
	// ARRANGE - LOAD THE PORTFOLIO AT EACH TARGET WIDTH
	for (const [width, height] of [[1366, 768], [1280, 720], [1024, 768], [639, 768], [640, 768], [667, 768]] as const) {
		await page.setViewportSize({ width, height });
		await page.goto("/fr/");

		// ACT - MEASURE THE CAROUSEL AND AVAILABLE WIDTH
		const dimensions = await page.evaluate(() => {
			const bounds = (selector: string) => (document.querySelector(selector) as HTMLElement).getBoundingClientRect();

			return {
				width: bounds("main").width,
				available: document.documentElement.clientWidth,
				player: bounds("video").width,
			};
		});

		// ASSERT - CHECK WIDTH CONSTRAINTS AND ALIGNMENT
		expect(dimensions.width).toBe(Math.min(608, dimensions.available - 32));
		expect(dimensions.player).toBeCloseTo(width < 640 ? dimensions.width / 1.75 : 352, 1);

		// ACT & ASSERT - SCROLL TO THE COUNTER AND CHECK ITS VISIBILITY
		await revealCounter(page);
	}
});
