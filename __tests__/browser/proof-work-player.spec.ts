import { expect } from "@playwright/test";
import { closePage, openPage, test } from "./coverage";
import { mediaOrigin, proofWorkPlayer, scrollProofWorkPlayerOutOfView } from "./helpers";

test("leaves the Proof Work counter clear of the footer at initial scroll position", async ({ page }) => {
	for (const [width, height] of [[1280, 665], [1280, 680], [1280, 700], [1280, 720], [1180, 820], [1180, 836], [1440, 850], [1440, 900]] as const) {
		await page.setViewportSize({ width, height });
		await page.goto("/fr/");
		const initial = await page.locator("[data-proof-work-counter]").evaluate((counter) => {
			const bounds = (selector: string) => (document.querySelector(selector) as HTMLElement).getBoundingClientRect();
			const footer = bounds("footer").top;
			const text = counter.getBoundingClientRect();
			return {
				scrollY,
				videoGap: footer - bounds("video").bottom,
				counterGap: footer - bounds(".reel + p").bottom,
				visible: document.elementFromPoint(text.x + text.width / 2, text.y + text.height / 2) === counter,
			};
		});
		expect(initial.scrollY).toBe(0);
		expect(initial.videoGap).toBeGreaterThanOrEqual(28);
		expect(initial.counterGap).toBeGreaterThanOrEqual(4);
		expect(initial.visible).toBe(true);
	}
});

test("fits the Proof Work controls and counter between sticky bars after scrolling", async ({ page }) => {
	for (const [width, height] of [[568, 320], [667, 375], [932, 430]] as const) {
		await page.setViewportSize({ width, height });
		await page.goto("/de/");
		const video = page.locator("video");
		await video.evaluate((element) => element.scrollIntoView({ block: "center" }));
		await expect(page.locator("[data-page-header]")).toHaveCSS("--scroll", "1");
		await video.evaluate((element) => {
			const header = (document.querySelector("header") as HTMLElement).getBoundingClientRect().bottom;
			scrollBy(0, element.getBoundingClientRect().top - header - 4);
		});
		await video.evaluate((element) => element.focus({ preventScroll: true }));
		await expect(video).toHaveJSProperty("controls", true);
		const result = await video.evaluate((element) => {
			const bounds = (selector: string) => (document.querySelector(selector) as HTMLElement).getBoundingClientRect();
			const box = element.getBoundingClientRect();
			return {
				size: box.height,
				topGap: box.top - bounds("header").bottom,
				bottomGap: bounds("footer").top - bounds(".reel + p").bottom,
				playerHit: document.elementFromPoint(box.x + box.width / 2, box.bottom - 12) === element,
			};
		});
		if (width === 568) expect(result.size).toBe(152);
		expect(result.topGap).toBeGreaterThanOrEqual(0);
		expect(result.bottomGap).toBeGreaterThanOrEqual(4);
		expect(result.playerHit).toBe(true);
		for (const direction of ["previous", "next"]) await page.locator(`[data-proof-work-direction="${direction}"]`).click({ trial: true });
	}
});

test("updates the Proof Work carousel and exposes pause controls for reduced motion", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/en/");

	const player = page.locator("[data-proof-work-player]");
	const transitionLoader = page.locator("[data-proof-work-transition-loader]");

	await expect(player).toHaveJSProperty("controls", true);
	await expect(player).toHaveAttribute("aria-label", "Timelapse 1");
	await expect(player.locator("source")).toHaveAttribute("src", `${mediaOrigin}/videos/timelapse/1.mp4`);
	await expect(player).toHaveCSS("color-scheme", "dark");
	await expect(transitionLoader.locator("span")).toHaveClass(/size-20/);

	await page.locator('[data-proof-work-direction="next"]').click();

	await expect(player).toHaveAttribute("aria-label", "Timelapse 2");
	await expect(page.locator("[aria-live] > .sr-only")).toHaveText("Video 2 of 6");
	expect(await player.evaluate((video) => video.closest(".reel")?.getAnimations({ subtree: true }).some((animation) => animation instanceof CSSTransition))).toBe(false);
	await expect(player.locator("source")).toHaveAttribute("src", `${mediaOrigin}/videos/timelapse/2.mp4`);
	await expect(player).toHaveAttribute("poster", /\/videos\/timelapse\/previews\/2\.avif$/);
	await expect(page.locator("[data-proof-work-counter]")).toHaveText("02/06");

	await expect
		.poll(() =>
			player.evaluate((element) => {
				if (!(element instanceof HTMLVideoElement)) throw new TypeError("Proof Work player must be a video element.");
				return element.paused;
			}),
		)
		.toBe(false);
});

test("recovers the Proof Work player after a rejected autoplay request", async ({ page }) => {
	await page.addInitScript(() => {
		const originalPlay = HTMLMediaElement.prototype.play;
		let blocked = true;

		Object.assign(window, { allowProofWorkPlayback: () => { blocked = false } });

		HTMLMediaElement.prototype.play = function play(this: HTMLMediaElement) {
			if (!blocked) return originalPlay.call(this);
			return Promise.reject(new DOMException("Autoplay blocked by test.", "NotAllowedError"));
		};
	});

	await page.goto("/en/");

	const player = page.locator("[data-proof-work-player]");
	const isPaused = () =>
		player.evaluate((element) => {
			if (!(element instanceof HTMLVideoElement)) throw new TypeError("Proof Work player must be a video element.");
			return element.paused;
		});

	await player.scrollIntoViewIfNeeded();
	await expect.poll(isPaused).toBe(true);
	const play = page.getByRole("button", { name: "Play", exact: true });
	await expect(play).toBeVisible();

	await page.evaluate(() => (window as unknown as { allowProofWorkPlayback: () => void }).allowProofWorkPlayback());
	await page.keyboard.press("Escape");

	await expect.poll(isPaused).toBe(false);
	await expect(play).toBeHidden();
});

test("swipes Proof Work clips without hijacking scrolling, zooming or seeking", async ({ browser }) => {
	const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
	const page = await openPage(context);
	await page.goto("/en/");
	const player = page.locator("[data-proof-work-player]");
	const counter = page.locator("[data-proof-work-counter]");
	await player.scrollIntoViewIfNeeded();
	await expect(player).toHaveJSProperty("controls", true);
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

	await swipe(-60, 70);
	await swipe(-80, 0, center, true);
	await swipe(-80, 0, controls);
	await expect(counter).toHaveText("01/06");
	await swipe(-80, 0);
	await expect(counter).toHaveText("02/06");
	await swipe(80, 0);
	await expect(counter).toHaveText("01/06");
	await closePage(page);
});

test("reveals Proof Work pause controls on tap while autoplaying on touch", async ({ browser }) => {
	const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
	const page = await openPage(context);

	await page.goto("/en/");

	const player = page.locator("[data-proof-work-player]");
	await player.evaluate((element) => element.scrollIntoView({ block: "center" }));

	expect(await page.evaluate(() => matchMedia("(min-width: 40rem) and (hover: hover) and (pointer: fine)").matches)).toBe(false);
	await expect(player).toHaveJSProperty("controls", false);

	await expect
		.poll(() =>
			player.evaluate((element) => {
				if (!(element instanceof HTMLVideoElement)) throw new TypeError("Proof Work player must be a video element.");
				return element.paused;
			}),
		)
		.toBe(false);

	await player.tap();
	await expect(player).toHaveJSProperty("controls", true);

	await closePage(page);
});

test("hides Proof Work controls again once the visitor switches clips", async ({ browser }) => {
	const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 1_024, height: 768 } });
	const page = await openPage(context);

	await page.goto("/en/");

	const player = page.locator("[data-proof-work-player]");
	const isPaused = () => player.evaluate((element) => (element as HTMLVideoElement).paused);

	await player.evaluate((element) => element.scrollIntoView({ block: "center" }));
	await expect.poll(isPaused, { timeout: 20_000 }).toBe(false);

	await player.tap();
	await expect(player).toHaveJSProperty("controls", true);

	const nextControl = page.locator('[data-proof-work-direction="next"]');
	const box = await nextControl.boundingBox();
	if (!box) throw new Error("The Proof Work next control must be laid out.");
	await page.touchscreen.tap(box.x + box.width - 20, box.y + box.height / 2);

	await expect(page.locator("[data-proof-work-counter]")).toHaveText("02/06");
	await expect(player).toHaveJSProperty("controls", false);

	await player.tap();
	await expect(player).toHaveJSProperty("controls", true);

	await closePage(page);
});

test("hides Proof Work controls again once the clip scrolls out of view", async ({ browser }) => {
	const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
	const page = await openPage(context);

	await page.goto("/en/");

	const player = page.locator("[data-proof-work-player]");
	const isPaused = () => player.evaluate((element) => (element as HTMLVideoElement).paused);

	await player.evaluate((element) => element.scrollIntoView({ block: "center" }));
	await expect.poll(isPaused, { timeout: 20_000 }).toBe(false);

	await player.tap();
	await expect(player).toHaveJSProperty("controls", true);

	await player.evaluate(async (element) => { await (element as HTMLVideoElement).play() });
	await expect.poll(isPaused).toBe(false);

	await page.evaluate(() => scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
	await expect(player).toHaveJSProperty("controls", false);

	await player.evaluate((element) => element.scrollIntoView({ block: "center" }));
	await expect.poll(isPaused, { timeout: 20_000 }).toBe(false);
	await expect(player).toHaveJSProperty("controls", false);

	await player.evaluate((element) => {
		const options = { bubbles: true, cancelable: true, pointerType: "touch", pointerId: 1 };
		element.dispatchEvent(new PointerEvent("pointerenter", options));
		element.dispatchEvent(new PointerEvent("pointerdown", options));
		element.dispatchEvent(new PointerEvent("pointercancel", options));
	});
	await expect(player).toHaveJSProperty("controls", false);

	await player.evaluate((element) => {
		element.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, cancelable: true, pointerType: "touch", pointerId: 1 }));
	});
	await expect(player).toHaveJSProperty("controls", true);

	await closePage(page);
});

test("keeps a Proof Work clip paused when the visitor uses the native pause control", async ({ browser }) => {
	const context = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } });
	const page = await openPage(context);

	await page.goto("/en/");

	const player = page.locator("[data-proof-work-player]");
	const isPaused = () => player.evaluate((element) => (element as HTMLVideoElement).paused);

	await player.evaluate((element) => element.scrollIntoView({ block: "center" }));
	await expect.poll(isPaused, { timeout: 20_000 }).toBe(false);
	await page.clock.install();

	await player.tap();
	await expect(player).toHaveJSProperty("controls", true);

	await player.evaluate((element) => {
		const video = element as HTMLVideoElement;
		video.pause();
		video.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, cancelable: true, pointerType: "touch", pointerId: 1 }));
	});

	await page.clock.fastForward(900);
	await expect.poll(isPaused).toBe(true);

	await closePage(page);
});

test("keeps the Proof Work card within the header and footer band on a landscape phone", async ({ page }) => {
	await page.setViewportSize({ width: 812, height: 375 });
	await page.goto("/en/");

	await page.evaluate(() => scrollTo(0, 2_000));
	await expect(page.locator("[data-page-header]")).toHaveCSS("--scroll", "1");
	await expect(page.locator("[data-header-scroll-content]")).toHaveCSS("height", "0px");

	const { card, band } = await page.evaluate(() => {
		const header = document.querySelector("[data-page-header-shell]")?.getBoundingClientRect();
		const footer = document.querySelector("[data-page-footer]")?.getBoundingClientRect();
		const activeCard = document.querySelector("[data-proof-work-active-card]")?.getBoundingClientRect();
		if (!header || !activeCard) throw new Error("The Proof Work card and the page header must be measurable.");

		return { card: activeCard.height, band: (footer ? footer.top : innerHeight) - header.bottom };
	});

	expect(card).toBeLessThanOrEqual(band);
});

test("does not resume a Proof Work clip the visitor paused", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/en/");

	const player = page.locator("[data-proof-work-player]");
	await player.evaluate((element) => element.scrollIntoView({ block: "center" }));

	await expect
		.poll(async () => player.evaluate((element) => (element as HTMLVideoElement).paused), { timeout: 20_000 })
		.toBe(false);
	await page.clock.install();

	await player.evaluate((element) => (element as HTMLVideoElement).pause());
	await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
	await page.clock.fastForward(600);
	await expect.poll(() => player.evaluate((element) => (element as HTMLVideoElement).paused)).toBe(true);
});

test("preserves the Proof Work audio preference across manual clip changes", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 950 });
	await page.goto("/en/");

	const player = page.locator("video[data-proof-work-player]");
	await expect(player).toHaveJSProperty("paused", false);
	await expect(player).toHaveJSProperty("muted", true);
	const volume = await player.evaluate((video: HTMLVideoElement) => {
		video.muted = false;
		video.volume = 0.4;
		return video.volume;
	});
	expect(volume).toBeCloseTo(0.4, 7);

	await page.locator('[data-proof-work-direction="next"]').click();
	await expect(player).toHaveAttribute("aria-label", "Timelapse 2");
	await expect(player).toHaveJSProperty("paused", false);
	await expect(player).toHaveJSProperty("muted", false);
	await expect(player).toHaveJSProperty("volume", volume);

	await player.evaluate((video: HTMLVideoElement) => { video.muted = true });
	await page.locator('[data-proof-work-direction="previous"]').click();
	await expect(player).toHaveAttribute("aria-label", "Timelapse 1");
	await expect(player).toHaveJSProperty("paused", false);
	await expect(player).toHaveJSProperty("muted", true);
});

test("advances the Proof Work carousel with sound when an unmuted clip ends", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/en/");

	const { player, isPaused, currentSource, settle } = proofWorkPlayer(page);
	await settle();

	await expect.poll(() => player.evaluate((element) => (element as HTMLVideoElement).readyState)).toBeGreaterThanOrEqual(1);

	await player.evaluate(
		(element) =>
			new Promise<void>((resolve) => {
				const video = element as HTMLVideoElement;
				video.addEventListener("ended", () => resolve(), { once: true });
				video.muted = false;
				video.currentTime = Math.max(0, video.duration - 0.2);
			}),
	);

	await expect(page.locator("[data-proof-work-counter]")).toHaveText("02/06");
	await expect.poll(currentSource, { timeout: 20_000 }).toContain("/videos/timelapse/2.mp4");
	await expect.poll(isPaused, { timeout: 20_000 }).toBe(false);
	await expect(player).toHaveJSProperty("muted", false);
});

test("keeps the Proof Work clip playing after the visitor presses the native play button", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/en/");

	const { player, isPaused, settle } = proofWorkPlayer(page);
	await settle();

	await player.evaluate((element) => (element as HTMLVideoElement).pause());
	await expect.poll(isPaused).toBe(true);

	await player.evaluate(async (element) => { await (element as HTMLVideoElement).play() });
	await expect.poll(isPaused).toBe(false);
	await page.clock.install();

	await player.dispatchEvent("pointerenter");
	await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
	await page.clock.fastForward(600);
	await expect.poll(isPaused).toBe(false);
});

test("honours a Proof Work pause taken in the same tick as a visibility change", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/en/");

	const { player, isPaused, settle } = proofWorkPlayer(page);
	await settle();

	const stayedPaused = await player.evaluate(async (element) => {
		const video = element as HTMLVideoElement;
		video.pause();
		document.dispatchEvent(new Event("visibilitychange"));
		await new Promise((resolve) => setTimeout(resolve, 800));
		return video.paused;
	});

	expect(stayedPaused).toBe(true);
	expect(await isPaused()).toBe(true);
});

test("honours a Proof Work pause taken after switching clips", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/en/");

	const { player, isPaused, currentSource, settle } = proofWorkPlayer(page);
	await settle();

	await page.locator('[data-proof-work-direction="next"]').click();
	await expect.poll(currentSource).toContain("/videos/timelapse/2.mp4");
	await expect.poll(isPaused, { timeout: 20_000 }).toBe(false);
	await page.clock.install();

	await player.evaluate((element) => (element as HTMLVideoElement).pause());
	await player.dispatchEvent("pointerenter");
	await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
	await page.clock.fastForward(600);
	await expect.poll(isPaused).toBe(true);
});

test("restores a visible Proof Work player when a clip fails to load", async ({ page }) => {
	await page.route("**/videos/timelapse/2.mp4", (route) => route.abort());
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/en/");

	const { player, settle } = proofWorkPlayer(page);
	await settle();

	await page.locator('[data-proof-work-direction="next"]').click();

	await expect(player).toHaveAttribute("aria-label", "Timelapse 2");
	await expect(player).toHaveCSS("opacity", "1");
	await expect(page.locator("[data-proof-work-transition-loader]")).toBeHidden();
});

test("keeps the Proof Work player visible when a clip switch cannot autoplay", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/en/");

	const { player, settle } = proofWorkPlayer(page);
	await settle();

	await page.evaluate(() => {
		Object.assign(window, { originalPlay: HTMLMediaElement.prototype.play });
		HTMLMediaElement.prototype.play = function play() {
			return Promise.reject(new DOMException("Autoplay blocked by test.", "NotAllowedError"));
		};
	});

	await page.locator('[data-proof-work-direction="next"]').click();

	await expect(player).toHaveAttribute("aria-label", "Timelapse 2");
	await expect(player).toHaveCSS("opacity", "1");
	const play = page.getByRole("button", { name: "Play", exact: true });
	await expect(play).toBeVisible();
	await expect(page.locator("[data-proof-work-transition-loader]")).toBeHidden();
	await page.evaluate(() => { HTMLMediaElement.prototype.play = (window as unknown as { originalPlay: typeof HTMLMediaElement.prototype.play }).originalPlay });
	await play.click();
	await expect(player).toHaveJSProperty("paused", false);
	await expect(play).toBeHidden();
});

test("loads the selected Proof Work clip while the card is below the visibility threshold", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/en/");

	const { currentSource, isPaused, settle } = proofWorkPlayer(page);
	await settle();

	await scrollProofWorkPlayerOutOfView(page);
	await expect.poll(isPaused).toBe(true);

	await page.locator('[data-proof-work-direction="next"]').dispatchEvent("click");

	await expect.poll(currentSource, { timeout: 20_000 }).toContain("/videos/timelapse/2.mp4");
	await expect(page.locator("[data-proof-work-counter]")).toHaveText("02/06");
});

test("keeps the Proof Work clip playing while it reports as the picture-in-picture element", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.addInitScript(() => {
		Object.defineProperty(document, "pictureInPictureElement", {
			configurable: true,
			get: () =>
				(window as unknown as { proofWorkPictureInPicture?: boolean }).proofWorkPictureInPicture
					? document.querySelector("[data-proof-work-player]") : null,
		});
	});
	await page.goto("/en/");

	const { player, isPaused, settle } = proofWorkPlayer(page);
	await settle();

	await page.evaluate(() => { (window as unknown as { proofWorkPictureInPicture: boolean }).proofWorkPictureInPicture = true });

	await scrollProofWorkPlayerOutOfView(page);
	await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
	await expect.poll(isPaused).toBe(false);

	expect(await player.evaluate((element) => element.getBoundingClientRect().bottom < 0)).toBe(true);
});

test("navigates Proof Work in both directions while reserving player keys and browser shortcuts", async ({ page }) => {
	await page.goto("/fr/");
	const { player, settle } = proofWorkPlayer(page);
	await settle();
	const counter = page.locator("[data-proof-work-counter]");
	const previous = page.locator('[data-proof-work-direction="previous"]');
	const next = page.locator('[data-proof-work-direction="next"]');
	await expect(counter).toHaveText("01/06");

	await previous.focus();
	await page.keyboard.press("ArrowLeft");
	await expect(counter).toHaveText("06/06");
	await expect(page.locator("[aria-live] > .sr-only")).toHaveText("Vidéo 6 sur 6");
	await expect(player.locator("source")).toHaveAttribute("src", /6\.mp4$/);
	await page.keyboard.press("ArrowRight");
	await expect(counter).toHaveText("01/06");

	await page.keyboard.press("Shift+ArrowLeft");
	await player.focus();
	await page.keyboard.press("ArrowRight");
	await next.click();
	await expect(counter).toHaveText("02/06");
	await expect(player).toHaveJSProperty("paused", false);
});

test("keeps Proof Work aligned through rapid direction changes", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 950 });
	await page.goto("/de/");
	const player = page.locator("[data-proof-work-player]");
	await expect(player).toHaveJSProperty("paused", false);
	const carousel = page.locator("[data-proof-work-carousel]");
	const bounds = await carousel.boundingBox();
	const sequence = ["next", "next", "previous", "next", "next"];
	for (const direction of sequence) await carousel.locator(`[data-proof-work-direction="${direction}"]`).dispatchEvent("click");

	await expect(carousel.locator("[data-proof-work-counter]")).toHaveText("04/06");
	await expect(carousel.locator("[aria-live] > .sr-only")).toHaveText("Video 4 von 6");
	await expect(player).toHaveJSProperty("paused", false);
	await expect(carousel.locator("video")).toHaveCount(1);
	await expect(carousel.locator('img[data-proof-work-preview="previous"]')).toHaveAttribute("src", /3\.avif$/);
	await expect(carousel.locator('img[data-proof-work-preview="next"]')).toHaveAttribute("src", /5\.avif$/);
	expect(await carousel.boundingBox()).toEqual(bounds);
});

test("keeps the Proof Work border above native controls without intercepting clicks", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 950 });
	await page.goto("/en/");
	const player = page.locator("[data-proof-work-player]");
	await player.hover();
	await expect(player).toHaveJSProperty("controls", true);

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
	expect(frame.width).toBe("1px");
	expect(frame.color).not.toBe("transparent");
	expect(frame.pointerEvents).toBe("none");
	expect(frame.layer).toBeGreaterThan(0);
});

test("keeps the Proof Work player and counter above the laptop footer without a width drop at 640px", async ({ page }) => {
	for (const [width, height] of [[1366, 768], [1280, 720], [1024, 768], [639, 768], [640, 768], [667, 768]] as const) {
		await page.setViewportSize({ width, height });
		await page.goto("/fr/");
		const dimensions = await page.evaluate(() => {
			const bounds = (selector: string) => (document.querySelector(selector) as HTMLElement).getBoundingClientRect();
			return {
				width: bounds("main").width,
				available: document.documentElement.clientWidth,
				gap: bounds("footer").top - bounds(".reel + p").bottom,
			};
		});
		expect(dimensions.width).toBe(Math.min(608, dimensions.available - 32));
		expect(dimensions.gap).toBeGreaterThanOrEqual(0);
	}
});
