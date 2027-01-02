import { expect } from "@playwright/test";
import { defaultLocale, getLegalPagePath, getLocalePath, localeConfigs, locales } from "@/src/lib/i18n/config";
import { getDictionary } from "@/src/lib/i18n/dictionaries";
import { closePage, openPage, test } from "./coverage";
import { mediaOrigin, pauseClock, revealBelowStickyHeader } from "./helpers";

const localizedNotFoundPages = locales.map((locale) => ({
	locale,
	title: getDictionary(locale).messages.notFound.title,
	backToPortfolio: getDictionary(locale).messages.labels.backToPortfolio,
}));

// TEST FOR ROOT REDIRECTS BY BROWSER LOCALE
test("keeps the default locale at the root and redirects every other supported browser locale", async ({ browser }) => {
	// ARRANGE - SET THE LOCAL SITE ORIGIN
	const siteOrigin = "http://127.0.0.1:4174";

	for (const locale of locales) {
		// ARRANGE - OPEN A CONTEXT FOR THE SELECTED LOCALE
		const context = await browser.newContext({ locale: localeConfigs[locale].intlLocale });
		const page = await openPage(context);

		// ACT - NAVIGATE TO THE SITE ROOT
		await page.goto(`${siteOrigin}/`);

		// ASSERT - REDIRECT ONLY NONDEFAULT SUPPORTED LOCALES
		await expect(page).toHaveURL(`${siteOrigin}${locale === defaultLocale ? "/" : getLocalePath(locale)}`);
		await closePage(page);
	}

	// ARRANGE - OPEN A BROWSER WITH AN UNSUPPORTED LANGUAGE
	const unsupportedContext = await browser.newContext({ locale: "it-CH" });
	const unsupportedPage = await openPage(unsupportedContext);

	// ACT - VISIT THE ROOT AGAIN
	await unsupportedPage.goto(`${siteOrigin}/`);

	// ASSERT - KEEP THE DEFAULT PAGE
	await expect(unsupportedPage).toHaveURL(`${siteOrigin}/`);
	await expect(unsupportedPage.locator("main")).toContainText(getDictionary(defaultLocale).messages.sections.profile);
	await closePage(unsupportedPage);
});

// INTEGRATION TESTS FOR LOCALIZED PAGES WITHOUT JAVASCRIPT
test.describe("localized portfolio without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	// TEST FOR STATIC BACK-TO-TOP NAVIGATION
	test("keeps the back-to-top link usable", async ({ page }) => {
		// ACT - OPEN THE ENGLISH PAGE WITHOUT SCRIPTS
		await page.goto("/en/");

		// ASSERT - EXPOSE THE NATIVE RETURN LINK
		await expect(page.locator("[data-back-to-top]")).toBeVisible();
	});

	// TEST FOR PROJECT ORDERING, LOCALIZED DATES AND ACCESSIBLE LINKS
	test("lists side projects newest first with localized dates and accessible destinations", async ({ page }) => {
		// ARRANGE - DEFINE THE EXPECTED DATE LABELS
		const dates = { en: "Feb 2024", fr: "Févr. 2024", de: "Feb. 2024" };

		// ACT - VISIT THE ROOT WITHOUT JAVASCRIPT
		await page.goto("/");

		// ASSERT - OMIT THE LOCALIZED PROJECT SECTION
		await expect(page.locator("#side-projects-title")).toHaveCount(0);

		for (const locale of locales) {
			// ACT - OPEN THE LOCALIZED PORTFOLIO
			await page.goto(getLocalePath(locale));

			// ASSERT - CHECK CHRONOLOGICAL ORDER, DATE LABELS AND DESTINATIONS
			const projects = page.locator('section[aria-labelledby="side-projects-title"] article');
			const timestamps = await projects.locator("time").evaluateAll((times) => times.map((time) => Date.parse(time.getAttribute("datetime") ?? "")));

			expect(timestamps.length).toBeGreaterThan(1);
			expect(timestamps.every(Number.isFinite)).toBe(true);
			expect(timestamps).toEqual(timestamps.toSorted((a, b) => b - a));

			const cli = projects.filter({ has: page.getByRole("heading", { name: "Open AutoTools" }) });
			await expect(cli.locator("time")).toHaveText(dates[locale]);
			await expect(cli).toContainText("Python, CLI");
			await expect(cli.getByRole("link", { name: "PyPI - Open AutoTools" })).toHaveAttribute("href", "https://pypi.org/project/Open-AutoTools/");
			await expect(cli.getByRole("link", { name: "GitHub - Open AutoTools" })).toHaveAttribute("href", "https://github.com/BabylooPro/Open-AutoTools");
			await expect(projects.getByRole("link", { name: /VS Marketplace/ })).toHaveAttribute("href", /^https:\/\/marketplace\.visualstudio\.com\//);
		}
	});

	// TEST FOR PROFESSIONAL AND PERSONAL HISTORY WITHOUT SCRIPTS
	test("separates professional roles from self-taught projects and preserves date precision", async ({ page }) => {
		// ACT - OPEN THE WORK HISTORY IN EACH SUPPORTED LANGUAGE
		for (const locale of locales) {
			await page.goto(getLocalePath(locale));

			// ASSERT - COMPARE ROLE GROUPS, HEADINGS AND LOCALIZED DATE PRECISION
			const { messages, portfolio } = getDictionary(locale);
			const history = page.getByRole("region", { name: messages.sections.experience });
			const jobs = history.locator("ol").first();
			const personal = history.locator("ol").last();

			await expect(jobs.getByRole("heading", { level: 3 })).toHaveCount(portfolio.experiences.filter((item) => item.role).length);

			const current = jobs.getByRole("article").filter({ hasText: "MIHOS" });
			await expect(current.locator("time")).toHaveAttribute("datetime", "2026-09");
			await expect(current.locator("time")).toContainText(messages.labels.since);
			await expect(history.getByRole("heading", { name: messages.labels.selfTaught, level: 3 })).toBeVisible();
			await expect(personal.getByRole("heading", { level: 4 })).toHaveText(portfolio.experiences.filter((item) => !item.role).map((item) => item.title));
			await expect(personal.locator("time")).toHaveText(["2014", "2017", "2010", "2014"]);
		}
	});
});

// TEST FOR MOBILE FALLBACK WITH MISSING INTERACTION CONTROLS
test("keeps a simplified mobile portfolio usable without carousel or back-to-top controls", async ({ page }) => {
	// ARRANGE - REMOVE OPTIONAL CONTROLS AND ENABLE NATIVE VIDEO CONTROLS
	await pauseClock(page);
	await page.setViewportSize({ width: 390, height: 844 });

	await page.addInitScript(() => {
		document.addEventListener("readystatechange", () => {
			for (const element of document.querySelectorAll("span[data-role][hidden], .reel button, [data-back-to-top]")) element.remove();

			document.querySelector("[data-proof-work-carousel]")?.removeAttribute("data-videos");
			document.querySelector("[data-proof-work-player]")?.setAttribute("controls", "");
		}, { once: true });
	});

	// ACT - LOAD THE SIMPLIFIED PAGE AND ADVANCE THE CLOCK
	await page.goto("/en/");

	await page.clock.fastForward(4_500);

	// ASSERT - KEEP THE REMAINING ROLE VISIBLE AND STILL
	await expect(page.locator("span[data-role]")).toBeVisible();
	await expect(page.locator("[data-mobile-role-rotator]")).not.toHaveAttribute("data-role-fading");

	// ACT - BRING THE VIDEO INTO VIEW
	const video = page.locator("[data-proof-work-player]");
	await video.scrollIntoViewIfNeeded();

	// ASSERT - PRESERVE NATIVE CONTROLS AND THE HEADER WITHOUT SCRIPT ERRORS
	await expect(video).toHaveJSProperty("controls", true);
	await expect(video).toHaveJSProperty("paused", true);
	await expect(page.locator("[data-page-header]")).toBeVisible();
	expect((await page.consoleMessages()).filter((message) => message.type() === "error").map((message) => message.text())).toEqual([]);
});

// TEST FOR FIRST-PARTY RUNTIME RESOURCES
test("keeps runtime resources on first-party origins", async ({ browser }) => {
	// ARRANGE - RECORD REQUESTS FROM A LOCALIZED BROWSER CONTEXT
	const context = await browser.newContext({ locale: "en-CH" });
	const page = await openPage(context);
	const siteOrigin = "http://127.0.0.1:4174";
	const requestedUrls = new Set<string>();

	page.on("request", (request) => requestedUrls.add(request.url()));

	for (const route of ["/", ...locales.map(getLocalePath)]) {
		// ACT - OPEN EACH ROOT OR LOCALIZED ROUTE
		await page.goto(`${siteOrigin}${route}`, { waitUntil: "domcontentloaded" });

		// ASSERT - REQUIRE VISIBLE MAIN CONTENT
		await expect(page.locator("main")).toBeVisible();
	}

	// ARRANGE - LOCATE THE ENGLISH CAROUSEL AND ITS NEXT CONTROL
	await page.goto(`${siteOrigin}/en/`, { waitUntil: "domcontentloaded" });

	const carousel = page.locator("[data-proof-work-carousel]");

	const nextControl = page.locator('[data-proof-work-direction="next"]');

	await revealBelowStickyHeader(nextControl);

	// ACT - ADVANCE THE CAROUSEL
	await nextControl.click();

	// ASSERT - CONFIRM THE VIDEO SOURCE CHANGES
	await expect(page.locator("[data-proof-work-player] source")).toHaveAttribute("src", `${mediaOrigin}/videos/timelapse/2.mp4`);

	// ACT - COLLECT MEDIA ORIGINS FROM THE MARKUP AND VIDEO DATA
	const carouselResourceOrigins = await carousel.evaluate((element) => {
		const urls = Array.from(element.querySelectorAll("img"), (image) => image.src);

		for (const video of element.querySelectorAll("video")) {
			urls.push(video.poster);
			for (const source of video.querySelectorAll("source")) urls.push(source.src);
		}

		const serializedVideos = element.getAttribute("data-videos");
		if (!serializedVideos) throw new Error("Proof Work carousel must declare its video sources.");

		const videos: unknown = JSON.parse(serializedVideos);
		if (!Array.isArray(videos)) throw new Error("Proof Work carousel video data must be an array.");

		for (const video of videos) {
			if (!video || typeof video !== "object") throw new Error("Proof Work carousel video data must contain objects.");

			const { preview, source } = video as Record<string, unknown>;
			if (typeof preview !== "string" || typeof source !== "string")
				throw new Error("Proof Work carousel video data must contain source and preview URLs.");

			urls.push(new URL(preview, window.location.href).href, new URL(source, window.location.href).href);
		}

		return urls.filter(Boolean).map((url) => new URL(url).origin);
	});

	// ASSERT - ALLOW ONLY EXPECTED MEDIA AND SITE ORIGINS
	expect(carouselResourceOrigins).toEqual(expect.arrayContaining([siteOrigin, mediaOrigin]));
	expect(carouselResourceOrigins.every((origin) => [siteOrigin, mediaOrigin].includes(origin))).toBe(true);

	await expect(page.locator('[data-proof-work-preview="previous"]')).toHaveAttribute("loading", "lazy");
	await expect(page.locator('[data-proof-work-preview="next"]')).toHaveAttribute("loading", "lazy");

	expect([...requestedUrls].filter((url) => !url.startsWith("data:")).every((url) => [siteOrigin, mediaOrigin].includes(new URL(url).origin))).toBe(true);

	await closePage(page);
});

// TEST FOR KEYBOARD FOCUS CONTRAST ON THE CURRENT LANGUAGE
test("paints a contrasting keyboard focus inside the current language", async ({ page }) => {
	// ARRANGE - LOAD EACH LOCALE AND LOCATE ITS ACTIVE LINK
	for (const locale of locales) {
		await page.goto(getLocalePath(locale));

		const current = page.locator('header a[aria-current="page"]');

		// ACT - NAVIGATE TO THE CURRENT LANGUAGE BY KEYBOARD
		await page.locator("header a").first().focus();

		for (let index = 0; index <= locales.indexOf(locale); index++) await page.keyboard.press("Tab");

		// ASSERT - CHECK THE ACTIVE LINK HAS FOCUS
		await expect(current).toBeFocused();

		for (const colorScheme of ["light", "dark"] as const) {
			// ACT - SWITCH THEMES AND SAMPLE THE RENDERED FOCUS OUTLINE
			await page.emulateMedia({ colorScheme });

			const image = await current.screenshot({ scale: "css" });

			const pixels = await page.evaluate(async (bytes) => {
				const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
				const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
				if (!context) throw new Error("Missing canvas context");

				context.drawImage(bitmap, 0, 0);

				const sample = (y: number) => Array.from(context.getImageData(bitmap.width / 2, y, 1, 1).data);

				return [sample(0), sample(1), sample(2)];
			}, Array.from(image));

			// ASSERT - VERIFY CONTRASTING BLACK AND WHITE PIXELS
			const black = [0, 0, 0, 255];
			const white = [255, 255, 255, 255];

			expect(pixels).toEqual(colorScheme === "light" ? [white, white, black] : [black, black, white]);
		}
	}
});

// TEST FOR IMMEDIATE COLOR INVERSION ON THE MISSING PAGE LINK
test("inverts the not-found link instantly without losing contrast", async ({ page }) => {
	// ARRANGE - LOCATE THE RETURN LINK AND DEFINE HOW TO READ ITS COLORS
	await page.goto("/fr/404.html");

	const link = page.locator("main a");

	const colors = () => link.evaluate((element) => {
		for (const animation of element.getAnimations()) {
			animation.pause();
			animation.currentTime = 52.5;
		}

		const { color, backgroundColor } = getComputedStyle(element);

		return [color, backgroundColor];
	});

	for (const colorScheme of ["light", "dark"] as const) {
		// ACT - APPLY THE SELECTED COLOR SCHEME
		await page.emulateMedia({ colorScheme });

		// ASSERT - CHECK INITIAL FOREGROUND AND BACKGROUND CONTRAST
		const initial = await colors();
		expect(initial[0]).not.toBe(initial[1]);

		// ACT - HOVER OVER THE LINK
		await link.hover();

		// ASSERT - REVERSE THE ORIGINAL COLORS
		expect(await colors()).toEqual(initial.toReversed());

		// ACT - MOVE AWAY FROM THE LINK
		await page.mouse.move(0, 0);

		// ASSERT - RESTORE THE INITIAL COLORS
		expect(await colors()).toEqual(initial);
	}
});

// TEST FOR DEFAULT STATIC ERROR PAGE IN BOTH THEMES
test("renders the static not-found page", async ({ page }) => {
	// ARRANGE - SELECT THE LIGHT COLOR SCHEME
	await page.emulateMedia({ colorScheme: "light" });

	// ACT - LOAD THE DEFAULT ERROR DOCUMENT
	await page.goto("/404.html");

	// ASSERT - VERIFY THE TITLE, CONTENT AND RETURN LINK
	await expect(page).toHaveTitle("Page not found | Max Remy");
	await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
	await expect(page.locator("main")).toHaveClass(/justify-center/);

	const backToPortfolio = page.getByRole("link", { name: "Back to portfolio" });
	await expect(backToPortfolio).toHaveAttribute("href", "/en/");
	await expect(backToPortfolio).toHaveCSS("background-color", "rgb(255, 255, 255)");
	await expect(backToPortfolio).toHaveCSS("color", "rgb(0, 0, 0)");

	// ACT - HOVER OVER THE RETURN LINK
	await backToPortfolio.hover();

	// ASSERT - CHECK THE LIGHT THEME HOVER COLORS
	await expect(backToPortfolio).toHaveCSS("background-color", "rgb(0, 0, 0)");
	await expect(backToPortfolio).toHaveCSS("color", "rgb(255, 255, 255)");

	// ACT - SET THE DARK THEME AND MOVE AWAY
	await page.locator("html").evaluate((element) => element.setAttribute("data-theme", "dark"));
	await page.mouse.move(0, 0);

	// ASSERT - CHECK THE DARK RESTING COLORS
	await expect(backToPortfolio).toHaveCSS("background-color", "rgb(0, 0, 0)");
	await expect(backToPortfolio).toHaveCSS("color", "rgb(255, 255, 255)");

	// ACT - HOVER AGAIN
	await backToPortfolio.hover();

	// ASSERT - INVERT THE DARK THEME COLORS
	await expect(backToPortfolio).toHaveCSS("background-color", "rgb(255, 255, 255)");
	await expect(backToPortfolio).toHaveCSS("color", "rgb(0, 0, 0)");
});

// TEST FOR LOCALIZED ERROR DOCUMENTS
test("renders a localized static not-found page for every locale", async ({ page }) => {
	// ARRANGE - DEFINE THE EXPECTED TITLE AND RETURN LABEL FOR EACH LOCALE
	for (const { locale, title, backToPortfolio } of localizedNotFoundPages) {
		// ACT - LOAD THE LOCALIZED ERROR PAGE
		await page.goto(`/${locale}/404.html`);

		// ASSERT - VERIFY THE DOCUMENT LANGUAGE AND RETURN DESTINATION
		await expect(page.locator("html")).toHaveAttribute("lang", localeConfigs[locale].htmlLang);
		await expect(page.getByRole("heading", { name: title })).toBeVisible();
		await expect(page.getByRole("link", { name: backToPortfolio })).toHaveAttribute("href", `/${locale}/`);
	}
});

// TEST FOR LEGAL LINKS AND LANGUAGE SWITCHING ACROSS LOCALES
test("keeps localized legal links and language switching on every locale", async ({ page }) => {
	// ACT - OPEN THE PRIVACY PAGE IN EACH SUPPORTED LANGUAGE
	for (const locale of locales) {
		await page.goto(getLegalPagePath(locale, "privacy"));

		// ASSERT - VERIFY THE LANGUAGE, FOOTER LINKS AND ALTERNATE LOCALES
		await expect(page.locator("html")).toHaveAttribute("lang", localeConfigs[locale].htmlLang);
		await expect(page.locator(`[data-page-footer] a[href="${getLegalPagePath(locale, "legal")}"]`)).toBeVisible();
		await expect(page.locator('main a[href^="mailto:"]')).toBeVisible();

		for (const targetLocale of locales)
			await expect(page.locator(`a[hreflang="${localeConfigs[targetLocale].htmlLang}"]`)).toHaveAttribute("href", getLegalPagePath(targetLocale, "privacy"));

		// ARRANGE - CHOOSE A DIFFERENT SUPPORTED LOCALE
		const alternateLocale = locales.find((targetLocale) => targetLocale !== locale);
		if (!alternateLocale) throw new Error("Each localized page needs an alternate language.");

		// ACT - FOLLOW ITS LANGUAGE LINK
		await page.locator(`a[hreflang="${localeConfigs[alternateLocale].htmlLang}"]`).click();

		// ASSERT - KEEP THE PRIVACY ROUTE IN THE NEW LOCALE
		await expect(page).toHaveURL(getLegalPagePath(alternateLocale, "privacy"));

		// ACT - OPEN THE LEGAL NOTICE
		await page.goto(getLegalPagePath(locale, "legal"));

		// ASSERT - CHECK ITS LOCALIZED FOOTER DESTINATION
		await expect(page.locator(`[data-page-footer] a[href="${getLegalPagePath(locale, "privacy")}"]`)).toBeVisible();
		await expect(page.locator('main a[href^="mailto:"]')).toBeVisible();
	}
});
