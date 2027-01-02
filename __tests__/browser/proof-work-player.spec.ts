import { expect } from "@playwright/test";
import { test } from "./coverage";
import { proofWorkPlayer } from "./helpers";

// TEST FOR RECOVERY FROM A BLOCKED AUTOPLAY REQUEST
test("recovers the Proof Work player after a rejected autoplay request", async ({ page }) => {
	// ARRANGE - SIMULATE A BROWSER THAT DENIES AUTOPLAY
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

	const { player, isPaused } = proofWorkPlayer(page);

	// ACT - SCROLL TO THE PLAYER
	await player.scrollIntoViewIfNeeded();

	// ASSERT - KEEP THE VIDEO PAUSED AND OFFER MANUAL PLAY
	await expect.poll(isPaused).toBe(true);

	const play = page.getByRole("button", { name: "Play", exact: true });
	await expect(play).toBeVisible();

	// ACT - ALLOW PLAYBACK AND SEND A KEYBOARD GESTURE
	await page.evaluate(() => (window as unknown as { allowProofWorkPlayback: () => void }).allowProofWorkPlayback());
	await page.keyboard.press("Escape");

	// ASSERT - RESUME PLAYBACK AND HIDE THE PLAY BUTTON
	await expect.poll(isPaused).toBe(false);
	await expect(play).toBeHidden();
});

// TEST FOR MANUAL PAUSE THROUGH A VISIBILITY EVENT
test("does not resume a Proof Work clip the visitor paused", async ({ page }) => {
	// ARRANGE - OPEN THE DESKTOP PLAYER
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/en/");

	const player = page.locator("[data-proof-work-player]");

	// ACT - CENTER THE CLIP
	await player.evaluate((element) => element.scrollIntoView({ block: "center" }));

	// ASSERT - CONFIRM THAT PLAYBACK HAS STARTED
	await expect
		.poll(async () => player.evaluate((element) => (element as HTMLVideoElement).paused), { timeout: 20_000 })
		.toBe(false);

	// ARRANGE - CONTROL ELAPSED TIME
	await page.clock.install();

	// ACT - PAUSE AND DISPATCH A VISIBILITY CHANGE
	await player.evaluate((element) => (element as HTMLVideoElement).pause());
	await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
	await page.clock.fastForward(600);

	// ASSERT - KEEP THE CLIP PAUSED
	await expect.poll(() => player.evaluate((element) => (element as HTMLVideoElement).paused)).toBe(true);
});

// TEST FOR AUDIO SETTINGS ACROSS MANUAL CLIP CHANGES
test("preserves the Proof Work audio preference across manual clip changes", async ({ page }) => {
	// ARRANGE - OPEN THE DESKTOP VIDEO
	await page.setViewportSize({ width: 1280, height: 950 });
	await page.goto("/en/");

	const player = page.locator("video[data-proof-work-player]");

	// ASSERT - VERIFY INITIAL PLAYBACK AND MUTE STATE
	await expect(player).toHaveJSProperty("paused", false);
	await expect(player).toHaveJSProperty("muted", true);

	// ACT - UNMUTE THE PLAYER AND SET THE VOLUME
	const volume = await player.evaluate((video: HTMLVideoElement) => {
		video.muted = false;
		video.volume = 0.4;

		return video.volume;
	});

	// ASSERT - CONFIRM THE CHOSEN VOLUME
	expect(volume).toBeCloseTo(0.4, 7);

	// ACT - SELECT THE NEXT CLIP
	await page.locator('[data-proof-work-direction="next"]').click();

	// ASSERT - KEEP SOUND AND VOLUME ON THE NEW CLIP
	await expect(player).toHaveAttribute("aria-label", "Timelapse 2");
	await expect(player).toHaveJSProperty("paused", false);
	await expect(player).toHaveJSProperty("muted", false);
	await expect(player).toHaveJSProperty("volume", volume);

	// ACT - MUTE THE VIDEO AND RETURN TO THE PREVIOUS CLIP
	await player.evaluate((video: HTMLVideoElement) => { video.muted = true });
	await page.locator('[data-proof-work-direction="previous"]').click();

	// ASSERT - RETAIN THE UPDATED AUDIO PREFERENCE
	await expect(player).toHaveAttribute("aria-label", "Timelapse 1");
	await expect(player).toHaveJSProperty("paused", false);
	await expect(player).toHaveJSProperty("muted", true);
});

// TEST FOR AUTOMATIC ADVANCE WITH SOUND
test("advances the Proof Work carousel with sound when an unmuted clip ends", async ({ page }) => {
	// ARRANGE - START THE FIRST CLIP AND TRACK ITS SOURCE AND PLAYBACK STATE
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/en/");

	const { player, isPaused, currentSource, settle } = proofWorkPlayer(page);
	await settle();

	// ASSERT - WAIT FOR VIDEO METADATA
	await expect.poll(() => player.evaluate((element) => (element as HTMLVideoElement).readyState)).toBeGreaterThanOrEqual(1);

	// ACT - ENABLE SOUND AND REACH THE END OF THE CLIP
	await player.evaluate(
		(element) =>
			new Promise<void>((resolve) => {
				const video = element as HTMLVideoElement;
				video.addEventListener("ended", () => resolve(), { once: true });
				video.muted = false;
				video.currentTime = Math.max(0, video.duration - 0.2);
			}),
	);

	// ASSERT - ADVANCE THE SOURCE AND COUNTER WITHOUT MUTING PLAYBACK
	await expect(page.locator("[data-proof-work-counter]")).toHaveText("02/06");
	await expect.poll(currentSource, { timeout: 20_000 }).toContain("/videos/timelapse/2.mp4");
	await expect.poll(isPaused, { timeout: 20_000 }).toBe(false);
	await expect(player).toHaveJSProperty("muted", false);
});

// TEST FOR NATIVE PLAYBACK AFTER A MANUAL PAUSE
test("keeps the Proof Work clip playing after the visitor presses the native play button", async ({ page }) => {
	// ARRANGE - START THE DESKTOP CLIP
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/en/");

	const { player, isPaused, settle } = proofWorkPlayer(page);
	await settle();

	// ACT - PAUSE THROUGH THE MEDIA API
	await player.evaluate((element) => (element as HTMLVideoElement).pause());

	// ASSERT - CONFIRM THE PAUSE
	await expect.poll(isPaused).toBe(true);

	// ACT - RESUME THROUGH THE NATIVE PLAYER
	await player.evaluate(async (element) => { await (element as HTMLVideoElement).play() });

	// ASSERT - CONFIRM PLAYBACK
	await expect.poll(isPaused).toBe(false);

	// ARRANGE - INSTALL THE EVENT CLOCK
	await page.clock.install();

	// ACT - SIMULATE POINTER ENTRY AND A VISIBILITY CHANGE
	await player.dispatchEvent("pointerenter");
	await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
	await page.clock.fastForward(600);

	// ASSERT - KEEP THE MANUALLY RESUMED CLIP PLAYING
	await expect.poll(isPaused).toBe(false);
});

// TEST FOR MANUAL PAUSE DURING A VISIBILITY CHANGE
test("honours a Proof Work pause taken in the same tick as a visibility change", async ({ page }) => {
	// ARRANGE - START PLAYBACK IN A VISIBLE DESKTOP PLAYER
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/en/");

	const { player, isPaused, settle } = proofWorkPlayer(page);
	await settle();

	// ACT - PAUSE AND DISPATCH A VISIBILITY EVENT IN THE SAME TICK
	const stayedPaused = await player.evaluate(async (element) => {
		const video = element as HTMLVideoElement;
		video.pause();
		document.dispatchEvent(new Event("visibilitychange"));
		await new Promise((resolve) => setTimeout(resolve, 800));

		return video.paused;
	});

	// ASSERT - PRESERVE THE MANUAL PAUSE
	expect(stayedPaused).toBe(true);
	expect(await isPaused()).toBe(true);
});

// TEST FOR MANUAL PAUSE ON A NEWLY SELECTED CLIP
test("honours a Proof Work pause taken after switching clips", async ({ page }) => {
	// ARRANGE - START PLAYBACK ON THE FIRST CLIP
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/en/");

	const { player, isPaused, currentSource, settle } = proofWorkPlayer(page);
	await settle();

	// ACT - SELECT THE NEXT CLIP
	await page.locator('[data-proof-work-direction="next"]').click();

	// ASSERT - CONFIRM THE NEW SOURCE IS PLAYING
	await expect.poll(currentSource).toContain("/videos/timelapse/2.mp4");
	await expect.poll(isPaused, { timeout: 20_000 }).toBe(false);

	// ARRANGE - CONTROL THE EVENT CLOCK
	await page.clock.install();

	// ACT - PAUSE AND TRIGGER POINTER AND VISIBILITY EVENTS
	await player.evaluate((element) => (element as HTMLVideoElement).pause());
	await player.dispatchEvent("pointerenter");
	await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
	await page.clock.fastForward(600);

	// ASSERT - KEEP THE SECOND CLIP PAUSED
	await expect.poll(isPaused).toBe(true);
});

// TEST FOR CIRCULAR SPINNER DURING VIDEO LOADING
test("keeps the Proof Work spinner circular while the next video is loading", async ({ page }) => {
	// ARRANGE - HOLD THE SECOND VIDEO REQUEST WHILE THE FIRST CLIP PLAYS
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
		// ACT - SELECT THE DELAYED CLIP
		await page.locator('[data-proof-work-direction="next"]').click();

		// ASSERT - CHECK THE CIRCULAR SPINNER AND SQUARE MEDIA CORNERS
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
		// ACT - RELEASE THE PENDING REQUEST
		release();
	}

	// ASSERT - HIDE THE SPINNER AFTER LOADING
	await expect(spinner).toBeHidden({ timeout: 20_000 });
});

// TEST FOR VISIBLE PLAYER AFTER A FAILED CLIP DOWNLOAD
test("restores a visible Proof Work player when a clip fails to load", async ({ page }) => {
	// ARRANGE - ABORT THE SECOND VIDEO REQUEST AND START THE FIRST CLIP
	await page.route("**/videos/timelapse/2.mp4", (route) => route.abort());

	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/en/");

	const { player, settle } = proofWorkPlayer(page);
	await settle();

	// ACT - NAVIGATE TO THE UNAVAILABLE CLIP
	await page.locator('[data-proof-work-direction="next"]').click();

	// ASSERT - KEEP THE PLAYER VISIBLE AND DISMISS THE LOADER
	await expect(player).toHaveAttribute("aria-label", "Timelapse 2");
	await expect(player).toHaveCSS("opacity", "1");
	await expect(page.locator("[data-proof-work-transition-loader]")).toBeHidden();
});

// TEST FOR MANUAL RECOVERY AFTER AUTOPLAY FAILS ON A CLIP CHANGE
test("keeps the Proof Work player visible when a clip switch cannot autoplay", async ({ page }) => {
	// ARRANGE - START THE FIRST CLIP AND BLOCK SUBSEQUENT PLAYBACK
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

	// ACT - SWITCH TO THE NEXT CLIP
	await page.locator('[data-proof-work-direction="next"]').click();

	// ASSERT - SHOW THE PLAYER AND MANUAL PLAY BUTTON WITHOUT THE LOADER
	await expect(player).toHaveAttribute("aria-label", "Timelapse 2");
	await expect(player).toHaveCSS("opacity", "1");

	const play = page.getByRole("button", { name: "Play", exact: true });
	await expect(play).toBeVisible();
	await expect(page.locator("[data-proof-work-transition-loader]")).toBeHidden();

	// ARRANGE - RESTORE THE NATIVE PLAY METHOD
	await page.evaluate(() => {
		const { originalPlay } = window as unknown as { originalPlay: typeof HTMLMediaElement.prototype.play };
		HTMLMediaElement.prototype.play = originalPlay;
	});

	// ACT - CLICK THE PLAY BUTTON
	await play.click();

	// ASSERT - RESUME PLAYBACK AND DISMISS THE BUTTON
	await expect(player).toHaveJSProperty("paused", false);
	await expect(play).toBeHidden();
});
