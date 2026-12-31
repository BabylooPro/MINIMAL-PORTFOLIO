import { expect } from "@playwright/test";
import { defaultLocale, getLegalPagePath, getLocalePath, localeConfigs, locales } from "@/src/lib/i18n/config";
import { getDictionary } from "@/src/lib/i18n/dictionaries";
import { closePage, openPage, test } from "./coverage";
import { mediaOrigin, revealBelowStickyHeader } from "./helpers";

const localizedNotFoundPages = locales.map((locale) => ({
	locale,
	title: getDictionary(locale).messages.notFound.title,
	backToPortfolio: getDictionary(locale).messages.labels.backToPortfolio,
}));

test("keeps the default locale at the root and redirects every other supported browser locale", async ({ browser }) => {
	const siteOrigin = "http://127.0.0.1:4174";

	for (const locale of locales) {
		const context = await browser.newContext({ locale: localeConfigs[locale].intlLocale });
		const page = await openPage(context);

		await page.goto(`${siteOrigin}/`);
		await expect(page).toHaveURL(`${siteOrigin}${locale === defaultLocale ? "/" : getLocalePath(locale)}`);
		await closePage(page);
	}

	const unsupportedContext = await browser.newContext({ locale: "it-CH" });
	const unsupportedPage = await openPage(unsupportedContext);

	await unsupportedPage.goto(`${siteOrigin}/`);
	await expect(unsupportedPage).toHaveURL(`${siteOrigin}/`);
	await expect(unsupportedPage.locator("main")).toContainText(getDictionary(defaultLocale).messages.sections.profile);
	await closePage(unsupportedPage);
});

test.describe("localized portfolio without JavaScript", () => {
	test.use({ javaScriptEnabled: false });

	test("keeps the back-to-top link usable", async ({ page }) => {
		await page.goto("/en/");
		await expect(page.locator("[data-back-to-top]")).toBeVisible();
	});

	test("lists side projects newest first with localized dates and accessible destinations", async ({ page }) => {
		const dates = { en: "Feb 2024", fr: "Févr. 2024", de: "Feb. 2024" };
		await page.goto("/");
		await expect(page.locator("#side-projects-title")).toHaveCount(0);

		for (const locale of locales) {
			await page.goto(getLocalePath(locale));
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

	test("separates professional roles from self-taught projects and preserves date precision", async ({ page }) => {
		for (const locale of locales) {
			await page.goto(getLocalePath(locale));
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

test("keeps a simplified mobile portfolio usable without carousel or back-to-top controls", async ({ page }) => {
	await page.clock.install({ time: 0 });
	await page.clock.pauseAt(1_000);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.addInitScript(() => {
		document.addEventListener("readystatechange", () => {
			for (const element of document.querySelectorAll("span[data-role][hidden], .reel button, [data-back-to-top]")) element.remove();
			document.querySelector("[data-proof-work-carousel]")?.removeAttribute("data-videos");
			document.querySelector("[data-proof-work-player]")?.setAttribute("controls", "");
		}, { once: true });
	});
	await page.goto("/en/");
	await page.clock.fastForward(4_500);
	await expect(page.locator("span[data-role]")).toBeVisible();
	await expect(page.locator("[data-mobile-role-rotator]")).not.toHaveAttribute("data-role-fading");
	const video = page.locator("[data-proof-work-player]");
	await video.scrollIntoViewIfNeeded();
	await expect(video).toHaveJSProperty("controls", true);
	await expect(video).toHaveJSProperty("paused", true);
	await expect(page.locator("[data-page-header]")).toBeVisible();
	expect((await page.consoleMessages()).filter((message) => message.type() === "error").map((message) => message.text())).toEqual([]);
});

test("keeps runtime resources on first-party origins", async ({ browser }) => {
	const context = await browser.newContext({ locale: "en-CH" });
	const page = await openPage(context);
	const siteOrigin = "http://127.0.0.1:4174";
	const requestedUrls = new Set<string>();

	page.on("request", (request) => requestedUrls.add(request.url()));

	for (const route of ["/", ...locales.map(getLocalePath)]) {
		await page.goto(`${siteOrigin}${route}`, { waitUntil: "domcontentloaded" });
		await expect(page.locator("main")).toBeVisible();
	}

	await page.goto(`${siteOrigin}/en/`, { waitUntil: "domcontentloaded" });
	const carousel = page.locator("[data-proof-work-carousel]");

	const nextControl = page.locator('[data-proof-work-direction="next"]');
	await revealBelowStickyHeader(nextControl);
	await nextControl.click();
	await expect(page.locator("[data-proof-work-player] source")).toHaveAttribute("src", `${mediaOrigin}/videos/timelapse/2.mp4`);

	const carouselResourceOrigins = await carousel.evaluate((element) => {
		const urls = [...Array.from(element.querySelectorAll<HTMLImageElement>("img")).map((image) => image.src), ...Array.from(element.querySelectorAll<HTMLVideoElement>("video")).flatMap((video) => [video.poster, ...Array.from(video.querySelectorAll<HTMLSourceElement>("source")).map((source) => source.src)])];
		const serializedVideos = element.getAttribute("data-videos");
		if (!serializedVideos) throw new Error("Proof Work carousel must declare its video sources.");

		const videos: unknown = JSON.parse(serializedVideos);
		if (!Array.isArray(videos)) throw new Error("Proof Work carousel video data must be an array.");

		for (const video of videos) {
			if (!video || typeof video !== "object") throw new Error("Proof Work carousel video data must contain objects.");

			const { preview, source } = video as Record<string, unknown>;
			if (typeof preview !== "string" || typeof source !== "string") throw new Error("Proof Work carousel video data must contain source and preview URLs.");

			urls.push(new URL(preview, window.location.href).href, new URL(source, window.location.href).href);
		}

		return urls.filter(Boolean).map((url) => new URL(url).origin);
	});

	expect(carouselResourceOrigins).toEqual(expect.arrayContaining([siteOrigin, mediaOrigin]));
	expect(carouselResourceOrigins.every((origin) => [siteOrigin, mediaOrigin].includes(origin))).toBe(true);

	await expect(page.locator('[data-proof-work-preview="previous"]')).toHaveAttribute("loading", "lazy");
	await expect(page.locator('[data-proof-work-preview="next"]')).toHaveAttribute("loading", "lazy");

	expect([...requestedUrls].filter((url) => !url.startsWith("data:")).every((url) => [siteOrigin, mediaOrigin].includes(new URL(url).origin))).toBe(true);

	await closePage(page);
});

test("paints a contrasting keyboard focus inside the current language", async ({ page }) => {
	for (const locale of locales) {
		await page.goto(getLocalePath(locale));
		const current = page.locator('header a[aria-current="page"]');
		await page.locator("header a").first().focus();
		for (let index = 0; index <= locales.indexOf(locale); index++) await page.keyboard.press("Tab");
		await expect(current).toBeFocused();

		for (const colorScheme of ["light", "dark"] as const) {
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
			const black = [0, 0, 0, 255];
			const white = [255, 255, 255, 255];
			expect(pixels).toEqual(colorScheme === "light" ? [white, white, black] : [black, black, white]);
		}
	}
});

test("inverts the not-found link instantly without losing contrast", async ({ page }) => {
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
		await page.emulateMedia({ colorScheme });
		const initial = await colors();
		expect(initial[0]).not.toBe(initial[1]);
		await link.hover();
		expect(await colors()).toEqual(initial.toReversed());
		await page.mouse.move(0, 0);
		expect(await colors()).toEqual(initial);
	}
});

test("renders the static not-found page", async ({ page }) => {
	await page.emulateMedia({ colorScheme: "light" });
	await page.goto("/404.html");

	await expect(page).toHaveTitle("Page not found | Max Remy");
	await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
	await expect(page.locator("main")).toHaveClass(/justify-center/);

	const backToPortfolio = page.getByRole("link", { name: "Back to portfolio" });
	await expect(backToPortfolio).toHaveAttribute("href", "/en/");
	await expect(backToPortfolio).toHaveCSS("background-color", "rgb(255, 255, 255)");
	await expect(backToPortfolio).toHaveCSS("color", "rgb(0, 0, 0)");

	await backToPortfolio.hover();
	await expect(backToPortfolio).toHaveCSS("background-color", "rgb(0, 0, 0)");
	await expect(backToPortfolio).toHaveCSS("color", "rgb(255, 255, 255)");

	await page.locator("html").evaluate((element) => element.setAttribute("data-theme", "dark"));
	await page.mouse.move(0, 0);
	await expect(backToPortfolio).toHaveCSS("background-color", "rgb(0, 0, 0)");
	await expect(backToPortfolio).toHaveCSS("color", "rgb(255, 255, 255)");

	await backToPortfolio.hover();
	await expect(backToPortfolio).toHaveCSS("background-color", "rgb(255, 255, 255)");
	await expect(backToPortfolio).toHaveCSS("color", "rgb(0, 0, 0)");
});

test("renders a localized static not-found page for every locale", async ({ page }) => {
	for (const { locale, title, backToPortfolio } of localizedNotFoundPages) {
		await page.goto(`/${locale}/404.html`);

		await expect(page.locator("html")).toHaveAttribute("lang", localeConfigs[locale].htmlLang);
		await expect(page.getByRole("heading", { name: title })).toBeVisible();
		await expect(page.getByRole("link", { name: backToPortfolio })).toHaveAttribute("href", `/${locale}/`);
	}
});

test("keeps localized legal links and language switching on every locale", async ({ page }) => {
	for (const locale of locales) {
		await page.goto(getLegalPagePath(locale, "privacy"));

		await expect(page.locator("html")).toHaveAttribute("lang", localeConfigs[locale].htmlLang);
		await expect(page.locator(`[data-page-footer] a[href="${getLegalPagePath(locale, "legal")}"]`)).toBeVisible();
		await expect(page.locator('main a[href^="mailto:"]')).toBeVisible();

		for (const targetLocale of locales) {
			await expect(page.locator(`a[hreflang="${localeConfigs[targetLocale].htmlLang}"]`)).toHaveAttribute("href", getLegalPagePath(targetLocale, "privacy"));
		}

		const alternateLocale = locales.find((targetLocale) => targetLocale !== locale);
		if (!alternateLocale) throw new Error("Each localized page needs an alternate language.");

		await page.locator(`a[hreflang="${localeConfigs[alternateLocale].htmlLang}"]`).click();
		await expect(page).toHaveURL(getLegalPagePath(alternateLocale, "privacy"));

		await page.goto(getLegalPagePath(locale, "legal"));
		await expect(page.locator(`[data-page-footer] a[href="${getLegalPagePath(locale, "privacy")}"]`)).toBeVisible();
		await expect(page.locator('main a[href^="mailto:"]')).toBeVisible();
	}
});
