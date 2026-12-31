import { expect, type Page } from "@playwright/test";
import { closePage, openPage, test } from "./coverage";
import { mediaOrigin, proofWorkPlayer, scrollProofWorkPlayerOutOfView } from "./helpers";

test("starts Proof Work only inside the unobstructed quarter of the player", async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 568 });
	await page.addInitScript(() => {
		document.addEventListener("play", () => { document.documentElement.dataset.started = "true" }, true);
	});
	await page.goto("/fr/");
	const video = page.locator("video");
	const time = () => video.evaluate((element) => (element as HTMLVideoElement).currentTime);
	const band = () => video.evaluate(async (element) => {
		for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
		const player = element.getBoundingClientRect();
		const top = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
		const bottom = document.querySelector("footer")?.getBoundingClientRect().top ?? innerHeight;
		return Math.max(0, Math.min(bottom, player.bottom) - Math.max(top, player.top)) / player.height;
	});

	expect(await band()).toBeLessThan(0.25);
	await expect(page.locator("html")).not.toHaveAttribute("data-started");
	await expect(video).toHaveJSProperty("paused", true);
	await page.setViewportSize({ width: 320, height: 500 });
	expect(await band()).toBe(0);
	expect(await time()).toBe(0);
	await page.setViewportSize({ width: 568, height: 320 });
	await video.evaluate((element) => element.scrollIntoView({ block: "center" }));
	expect(await band()).toBeGreaterThanOrEqual(0.25);
	await expect.poll(time).toBeGreaterThan(0);

	await page.setViewportSize({ width: 1280, height: 720 });
	await video.evaluate((element) => element.scrollIntoView({ block: "center" }));
	const position = (ratio: number) => video.evaluate((element, fraction) => {
		const rect = element.getBoundingClientRect();
		const edge = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
		scrollBy({ top: rect.bottom - edge - rect.height * fraction, behavior: "instant" });
	}, ratio);
	await expect(page.locator("[data-page-header]")).toHaveCSS("--scroll", "1");
	await position(0.25);
	expect(await band()).toBe(0.25);
	await expect(video).toHaveJSProperty("paused", false);
	await page.locator("[data-page-header]").evaluate((el) => { el.style.paddingTop = "4px" });
	expect(await band()).toBeLessThan(0.25);
	await expect(video).toHaveJSProperty("paused", true);
	const pausedAt = await time();
	await position(0);
	expect(await band()).toBe(0);
	expect(await time()).toBe(pausedAt);
	await position(0.5);
	await expect.poll(time).toBeGreaterThan(pausedAt);
	await video.evaluate((el) => (el as HTMLVideoElement).pause());
	await position(0);
	expect(await band()).toBe(0);
	await position(0.5);
	expect(await band()).toBeGreaterThan(0.25);
	await expect(video).toHaveJSProperty("paused", true);
});

test("keeps Proof Work playback synchronized across rapid scrolling and tab visibility changes", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 720 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/de/");
	const { player, settle } = proofWorkPlayer(page);
	await settle();
	const background = (hidden: boolean) => page.evaluate((value) => {
		Object.defineProperty(document, "hidden", { configurable: true, value });
		document.dispatchEvent(new Event("visibilitychange"));
	}, hidden);
	await background(true);
	await expect(player).toHaveJSProperty("paused", true);
	await background(false);
	await expect(player).toHaveJSProperty("paused", false);

	await player.evaluate(async (el) => {
		for (const ratio of [0, 0.5, 0, 0.5, 0.125]) {
			const rect = el.getBoundingClientRect();
			const top = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
			scrollBy({ top: rect.bottom - top - rect.height * ratio, behavior: "instant" });
			await new Promise(requestAnimationFrame);
		}
	});
	await expect(player).toHaveJSProperty("paused", true);
	const counter = page.locator("[data-proof-work-counter]");
	await page.locator('[data-proof-work-direction="previous"]').dispatchEvent("click");
	await expect(counter).toHaveText("06/06");
	await expect(player).toHaveJSProperty("paused", true);
	await settle();
	for (let index = 0; index < 7; index++) {
		await page.locator('[data-proof-work-direction="next"]').dispatchEvent("click");
		await expect(counter).toHaveText(`0${index % 6 + 1}/06`);
	}
	await expect.poll(() => player.evaluate((el) => (el as HTMLVideoElement).currentTime)).toBeGreaterThan(0);
});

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

test("keeps the initial scroll position and lets visitors scroll to the Proof Work counter", async ({ page }) => {
	for (const [width, height] of [[1280, 665], [1280, 680], [1280, 700], [1280, 720], [1180, 820], [1180, 836], [1440, 850], [1440, 900]] as const) {
		await page.setViewportSize({ width, height });
		await page.goto("/fr/");
		expect(await page.evaluate(() => scrollY)).toBe(0);
		await expect(page.locator("[data-proof-work-counter]")).toHaveText("01/06");
		await revealCounter(page);
	}
});

test("keeps the Proof Work controls and counter reachable by scrolling past sticky bars", async ({ page }) => {
	for (const [width, height] of [[568, 320], [667, 375], [932, 430], [1440, 400]] as const) {
		await page.setViewportSize({ width, height });
		await page.goto("/de/");
		const video = page.locator("video");
		await video.evaluate((element) => element.scrollIntoView({ block: "center" }));
		await expect(page.locator("[data-page-header]")).toHaveCSS("--scroll", "1");
		for (const direction of ["previous", "next"]) await page.locator(`[data-proof-work-direction="${direction}"]`).click({ trial: true });
		await revealCounter(page);
		await video.evaluate((element) => element.focus({ preventScroll: true }));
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

test("applies the Proof Work visibility threshold when the player exceeds the landscape viewing area", async ({ page }) => {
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

	expect(card).toBeGreaterThan(band);
	const { player, isPaused } = proofWorkPlayer(page);
	for (const visible of [card / 4 - 1, card / 4, card / 4 - 1, card / 4 + 1]) {
		await player.evaluate((element, pixels) => {
			const header = document.querySelector("header") as HTMLElement;
			scrollBy({ top: element.getBoundingClientRect().bottom - header.getBoundingClientRect().bottom - pixels, behavior: "instant" });
		}, visible);
		await expect.poll(isPaused).toBe(visible < card / 4);
	}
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

test("keeps the Proof Work spinner circular while the next video is loading", async ({ page }) => {
	let release!: () => void;
	const pending = new Promise<void>((resolve) => { release = resolve });
	await page.route("**/videos/timelapse/2.mp4", async (route) => {
		await pending;
		await route.continue();
	});
	await page.goto("/en/");
	const { player, settle } = proofWorkPlayer(page);
	await settle();
	const spinner = page.locator("[data-proof-work-transition-loader] span");
	try {
		await page.locator('[data-proof-work-direction="next"]').click();
		await expect(spinner).toBeVisible();
		await expect(spinner).toHaveCSS("animation-name", "spin");
		await expect(spinner).toHaveCSS("border-width", "3px");
		expect(await spinner.evaluate((el) => {
			const radius = getComputedStyle(el).borderTopLeftRadius;
			return el.clientWidth === el.clientHeight && (radius === "50%" || Number.parseFloat(radius) >= el.clientWidth / 2);
		})).toBe(true);
		await expect(player).toHaveCSS("border-radius", "0px");
		await expect(page.locator(".reel picture").first()).toHaveCSS("border-radius", "0px");
	} finally {
		release();
	}
	await expect(spinner).toBeHidden({ timeout: 20_000 });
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

test("keeps Proof Work at its target width across the 640px breakpoint and on laptops", async ({ page }) => {
	for (const [width, height] of [[1366, 768], [1280, 720], [1024, 768], [639, 768], [640, 768], [667, 768]] as const) {
		await page.setViewportSize({ width, height });
		await page.goto("/fr/");
		const dimensions = await page.evaluate(() => {
			const bounds = (selector: string) => (document.querySelector(selector) as HTMLElement).getBoundingClientRect();
			return {
				width: bounds("main").width,
				available: document.documentElement.clientWidth,
				player: bounds("video").width,
			};
		});
		expect(dimensions.width).toBe(Math.min(608, dimensions.available - 32));
		expect(dimensions.player).toBeCloseTo(width < 640 ? dimensions.width / 1.75 : 352, 1);
		await revealCounter(page);
	}
});
