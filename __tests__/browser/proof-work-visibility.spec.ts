import { expect } from "@playwright/test";
import { test } from "./coverage";
import { proofWorkPlayer, scrollProofWorkPlayerOutOfView } from "./helpers";

// TEST FOR AUTOPLAY AT ONE QUARTER OF THE UNOBSTRUCTED PLAYER
test("starts Proof Work only inside the unobstructed quarter of the player", async ({ page }) => {
	// ARRANGE - TRACK PLAYBACK AND MEASURE THE VISIBLE BAND BETWEEN STICKY BARS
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

	// ASSERT - PREVENT PLAYBACK BELOW THE THRESHOLD
	expect(await band()).toBeLessThan(0.25);
	await expect(page.locator("html")).not.toHaveAttribute("data-started");
	await expect(video).toHaveJSProperty("paused", true);

	// ACT - REDUCE THE AVAILABLE HEIGHT
	await page.setViewportSize({ width: 320, height: 500 });

	// ASSERT - KEEP THE FULLY COVERED VIDEO PAUSED
	expect(await band()).toBe(0);
	expect(await time()).toBe(0);

	// ACT - ROTATE TO LANDSCAPE AND CENTER THE VIDEO
	await page.setViewportSize({ width: 568, height: 320 });
	await video.evaluate((element) => element.scrollIntoView({ block: "center" }));

	// ASSERT - START PLAYBACK ONCE ENOUGH OF THE PLAYER IS VISIBLE
	expect(await band()).toBeGreaterThanOrEqual(0.25);
	await expect.poll(time).toBeGreaterThan(0);

	// ARRANGE - PREPARE DESKTOP POSITIONING BY VISIBLE FRACTION
	await page.setViewportSize({ width: 1280, height: 720 });
	await video.evaluate((element) => element.scrollIntoView({ block: "center" }));

	const position = (ratio: number) => video.evaluate((element, fraction) => {
		const rect = element.getBoundingClientRect();
		const edge = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;

		scrollBy({ top: rect.bottom - edge - rect.height * fraction, behavior: "instant" });
	}, ratio);

	// ASSERT - CHECK THE COMPACT HEADER STATE
	await expect(page.locator("[data-page-header]")).toHaveCSS("--scroll", "1");

	// ACT - EXPOSE EXACTLY A QUARTER OF THE PLAYER
	await position(0.25);

	// ASSERT - ALLOW PLAYBACK AT THE BOUNDARY
	expect(await band()).toBe(0.25);
	await expect(video).toHaveJSProperty("paused", false);

	// ACT - INCREASE THE HEADER OBSTRUCTION
	await page.locator("[data-page-header]").evaluate((el) => { el.style.paddingTop = "4px" });

	// ASSERT - PAUSE BELOW THE THRESHOLD
	expect(await band()).toBeLessThan(0.25);
	await expect(video).toHaveJSProperty("paused", true);

	// ACT - RECORD THE PAUSE TIME AND HIDE THE PLAYER
	const pausedAt = await time();
	await position(0);

	// ASSERT - KEEP THE HIDDEN VIDEO PAUSED
	expect(await band()).toBe(0);
	expect(await time()).toBe(pausedAt);

	// ACT - REVEAL HALF THE PLAYER
	await position(0.5);

	// ASSERT - RESUME BEYOND THE SAVED TIME
	await expect.poll(time).toBeGreaterThan(pausedAt);

	// ACT - PAUSE MANUALLY AND HIDE THE PLAYER
	await video.evaluate((el) => (el as HTMLVideoElement).pause());
	await position(0);

	// ASSERT - VERIFY COMPLETE OCCLUSION
	expect(await band()).toBe(0);

	// ACT - REVEAL HALF THE PLAYER AGAIN
	await position(0.5);

	// ASSERT - RESPECT THE MANUAL PAUSE DESPITE SUFFICIENT VISIBILITY
	expect(await band()).toBeGreaterThan(0.25);
	await expect(video).toHaveJSProperty("paused", true);
});

// TEST FOR PLAYBACK THROUGH RAPID SCROLLING AND TAB CHANGES
test("keeps Proof Work playback synchronized across rapid scrolling and tab visibility changes", async ({ page }) => {
	// ARRANGE - START THE GERMAN PLAYER AND PREPARE TAB VISIBILITY EVENTS
	await page.setViewportSize({ width: 1280, height: 720 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/de/");

	const { player, settle } = proofWorkPlayer(page);
	await settle();

	const background = (hidden: boolean) => page.evaluate((value) => {
		Object.defineProperty(document, "hidden", { configurable: true, value });
		document.dispatchEvent(new Event("visibilitychange"));
	}, hidden);

	// ACT - HIDE THE TAB
	await background(true);

	// ASSERT - PAUSE PLAYBACK
	await expect(player).toHaveJSProperty("paused", true);

	// ACT - RESTORE THE TAB
	await background(false);

	// ASSERT - RESUME THE CLIP
	await expect(player).toHaveJSProperty("paused", false);

	// ACT - CROSS THE VISIBILITY THRESHOLD REPEATEDLY
	await player.evaluate(async (el) => {
		for (const ratio of [0, 0.5, 0, 0.5, 0.125]) {
			const rect = el.getBoundingClientRect();
			const top = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;

			scrollBy({ top: rect.bottom - top - rect.height * ratio, behavior: "instant" });
			await new Promise(requestAnimationFrame);
		}
	});

	// ASSERT - PAUSE AT THE FINAL LOW VISIBILITY
	await expect(player).toHaveJSProperty("paused", true);

	// ACT - NAVIGATE BACKWARD WHILE THE PLAYER IS MOSTLY HIDDEN
	const counter = page.locator("[data-proof-work-counter]");
	await page.locator('[data-proof-work-direction="previous"]').dispatchEvent("click");

	// ASSERT - WRAP TO THE LAST CLIP WITHOUT PLAYING
	await expect(counter).toHaveText("06/06");
	await expect(player).toHaveJSProperty("paused", true);

	// ARRANGE - BRING THE PLAYER BACK INTO VIEW
	await settle();

	for (let index = 0; index < 7; index++) {
		// ACT - ADVANCE ONE CLIP
		await page.locator('[data-proof-work-direction="next"]').dispatchEvent("click");

		// ASSERT - UPDATE THE CIRCULAR COUNTER
		await expect(counter).toHaveText(`0${index % 6 + 1}/06`);
	}

	// ASSERT - VERIFY PLAYBACK PROGRESSES AFTER NAVIGATION
	await expect.poll(() => player.evaluate((el) => (el as HTMLVideoElement).currentTime)).toBeGreaterThan(0);
});

// TEST FOR PLAYBACK THRESHOLD FOR AN OVERSIZED LANDSCAPE PLAYER
test("applies the Proof Work visibility threshold when the player exceeds the landscape viewing area", async ({ page }) => {
	// ARRANGE - LOAD THE PAGE IN A SHORT LANDSCAPE VIEWPORT
	await page.setViewportSize({ width: 812, height: 375 });
	await page.goto("/en/");

	// ACT - SCROLL BEYOND THE HEADER
	await page.evaluate(() => scrollTo(0, 2_000));

	// ASSERT - CONFIRM THE STICKY BARS ARE IN POSITION
	await expect(page.locator("[data-page-header]")).toHaveCSS("--scroll", "1");
	await expect(page.locator("[data-header-scroll-content]")).toHaveCSS("height", "0px");

	// ACT - MEASURE THE CARD AND UNOBSTRUCTED AREA
	const { card, band } = await page.evaluate(() => {
		const header = document.querySelector("[data-page-header-shell]")?.getBoundingClientRect();
		const footer = document.querySelector("[data-page-footer]")?.getBoundingClientRect();
		const activeCard = document.querySelector("[data-proof-work-active-card]")?.getBoundingClientRect();
		if (!header || !activeCard) throw new Error("The Proof Work card and the page header must be measurable.");

		return { card: activeCard.height, band: (footer ? footer.top : innerHeight) - header.bottom };
	});

	// ASSERT - REQUIRE A CARD TALLER THAN THE AVAILABLE SPACE
	expect(card).toBeGreaterThan(band);

	const { player, isPaused } = proofWorkPlayer(page);

	for (const visible of [card / 4 - 1, card / 4, card / 4 - 1, card / 4 + 1]) {
		// ACT - EXPOSE THE SELECTED NUMBER OF PIXELS
		await player.evaluate((element, pixels) => {
			const header = document.querySelector("header") as HTMLElement;
			scrollBy({ top: element.getBoundingClientRect().bottom - header.getBoundingClientRect().bottom - pixels, behavior: "instant" });
		}, visible);

		// ASSERT - PAUSE ONLY BELOW ONE QUARTER OF THE CARD
		await expect.poll(isPaused).toBe(visible < card / 4);
	}
});

// TEST FOR SOURCE UPDATES BELOW THE PLAYBACK THRESHOLD
test("loads the selected Proof Work clip while the card is below the visibility threshold", async ({ page }) => {
	// ARRANGE - START A VISIBLE CLIP AND TRACK ITS SOURCE
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/en/");

	const { currentSource, isPaused, settle } = proofWorkPlayer(page);
	await settle();

	// ACT - SCROLL THE PLAYER OUT OF VIEW
	await scrollProofWorkPlayerOutOfView(page);

	// ASSERT - PAUSE THE HIDDEN CLIP
	await expect.poll(isPaused).toBe(true);

	// ACT - SELECT THE NEXT CLIP WHILE OFFSCREEN
	await page.locator('[data-proof-work-direction="next"]').dispatchEvent("click");

	// ASSERT - UPDATE THE VIDEO SOURCE AND COUNTER
	await expect.poll(currentSource, { timeout: 20_000 }).toContain("/videos/timelapse/2.mp4");
	await expect(page.locator("[data-proof-work-counter]")).toHaveText("02/06");
});

// TEST FOR PICTURE-IN-PICTURE PLAYBACK OUTSIDE THE VIEWPORT
test("keeps the Proof Work clip playing while it reports as the picture-in-picture element", async ({ page }) => {
	// ARRANGE - SIMULATE PICTURE-IN-PICTURE SUPPORT AND START PLAYBACK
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

	// ACT - ENABLE PICTURE-IN-PICTURE AND SCROLL THE VIDEO OFFSCREEN
	await page.evaluate(() => { (window as unknown as { proofWorkPictureInPicture: boolean }).proofWorkPictureInPicture = true });

	await scrollProofWorkPlayerOutOfView(page);
	await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

	// ASSERT - KEEP THE OFFSCREEN VIDEO PLAYING
	await expect.poll(isPaused).toBe(false);

	expect(await player.evaluate((element) => element.getBoundingClientRect().bottom < 0)).toBe(true);
});
