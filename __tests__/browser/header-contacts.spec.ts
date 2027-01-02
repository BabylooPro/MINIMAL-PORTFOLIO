import { expect } from "@playwright/test";
import { test } from "./coverage";
import { pauseClock } from "./helpers";

// INTEGRATION TESTS FOR CONTACT LINKS AND COPY FEEDBACK
test.describe("contact tooltips", () => {
	test.use({ viewport: { width: 320, height: 568 } });

	test.beforeEach(async ({ page }) => {
		await page.addInitScript(() => {
			window.addEventListener("click", (event) => {
				const link = (event.target as Element).closest("a");
				if (!link?.querySelector("output")) return;
				if (!event.defaultPrevented) link.dataset.activation = link.href;
				event.preventDefault();
			});
		});
	});

	for (const [language, cv, copied] of [
		["fr", "Télécharger le CV", "Copié"],
		["en", "Download CV", "Copied"],
		["de", "Lebenslauf herunterladen", "Kopiert"],
	] as const)
		// TEST FOR COPYING CONTACT DETAILS BY CLICK AND ENTER IN EACH LOCALE
		test(`copies both contact formats on click and Enter in ${language}`, async ({ page }) => {
			// ARRANGE - LOAD THE LOCALE AND RECORD CLIPBOARD WRITES
			await page.goto(`/${language}/`);

			const writes: string[] = [];
			await page.exposeFunction("recordCopy", (value: string) => writes.push(value));

			await page.evaluate(() => {
				Object.defineProperty(navigator, "clipboard", { value: { writeText: Reflect.get(window, "recordCopy") } });
			});

			// ASSERT - CHECK THE EXPANDED CV LABEL
			await expect(page.locator('[data-contact="cv"] svg')).toHaveCount(0);
			await expect(page.locator('[data-contact="cv"]')).toHaveText(cv);

			// ARRANGE - TRACK COPIED ADDRESSES ACROSS HEADER STATES
			const expected: string[] = [];
			for (const compact of [false, true]) {
				if (compact) {
					// ACT - COLLAPSE THE CONTACT ROW
					await page.evaluate(() => scrollTo(0, 420));

					// ASSERT - SHOW THE COMPACT CV ICON
					await expect(page.locator("#cv svg")).toBeVisible();
				}

				for (const [id, href] of [["email", "mailto:maxremy.dev@gmail.com"], ["phone", "tel:+41798730605"]] as const) {
					// ARRANGE - LOCATE THE CURRENT CONTACT LINK
					const link = page.locator(compact ? `#${id}` : `[data-contact="${id}"]`);

					// ASSERT - VERIFY ITS NATIVE TARGET
					await expect(link).toHaveAttribute("href", href);

					// ACT - ACTIVATE THE PHONE BY KEYBOARD OR THE EMAIL BY CLICK
					if (id === "phone") {
						await link.press("Enter");

						// ASSERT - KEEP KEYBOARD FOCUS ON THE PHONE
						await expect(link).toBeFocused();
					} else await link.click();

					// ASSERT - CHECK ACTIVATION, LOCALIZED FEEDBACK AND CLIPBOARD ORDER
					await expect(link).toHaveAttribute("data-activation", href);

					const feedback = link.getByRole("status");
					await expect(feedback).toHaveText(copied);
					await expect(feedback).toBeInViewport({ ratio: 1 });
					await expect(feedback).toHaveCSS("pointer-events", "none");
					await expect(page.locator("header output:not(:empty)")).toHaveCount(1);

					expected.push(new URL(href).pathname);
					expect(writes).toEqual(expected);
				}
			}
		});

	// TEST FOR CONTACT GESTURES THAT MUST NOT COPY
	test("ignores secondary clicks, link drags and native selections", async ({ page }) => {
		// ARRANGE - TRACK COPY ATTEMPTS AND LOCATE THE EMAIL AND TITLE
		await page.goto("/en/");
		await page.evaluate(() => {
			Object.defineProperty(navigator, "clipboard", {
				value: {
					async writeText() { document.body.dataset.copied = "true" },
				}
			});
		});

		const email = page.locator('[data-contact="email"]');
		const title = page.locator("h1");

		// ACT - RIGHT-CLICK, DRAG AND SELECT TITLE TEXT
		await email.click({ button: "right" });
		await email.dragTo(title);
		await title.dblclick();

		// ASSERT - VERIFY A NATIVE SELECTION EXISTS
		const selected = await page.evaluate(() => getSelection()?.toString());
		expect(selected?.trim()).toBeTruthy();

		// ACT - DISPATCH A CLICK WHILE TEXT IS SELECTED
		await email.dispatchEvent("click");

		// ASSERT - PRESERVE THE SELECTION WITHOUT COPYING
		expect(await page.evaluate(() => getSelection()?.toString())).toBe(selected);
		await expect(page.locator("body")).not.toHaveAttribute("data-copied");
		await expect(email.locator("output")).toBeEmpty();
	});

	// TEST FOR COPY FEEDBACK TIMING AND FAILED WRITES
	test("confirms only successful copies and restarts the confirmation delay", async ({ page }) => {
		// ARRANGE - FREEZE THE CLOCK AND SIMULATE UNAVAILABLE CLIPBOARD ACCESS
		await page.goto("/fr/");
		await pauseClock(page);

		const email = page.locator('[data-contact="email"]');
		const phone = page.locator('[data-contact="phone"]');
		const visible = page.locator("header output:not(:empty)");
		await page.evaluate(() => {
			Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
		});

		// ACT - ACTIVATE THE EMAIL LINK
		await email.click();

		// ASSERT - KEEP NATIVE ACTIVATION WITHOUT A CONFIRMATION
		await expect(email).toHaveAttribute("data-activation", /^mailto:/);
		await expect(visible).toHaveCount(0);

		// ARRANGE - REJECT THE FIRST CLIPBOARD WRITE AND ALLOW LATER ATTEMPTS
		await page.evaluate(() => {
			let denied = true;
			Object.defineProperty(navigator, "clipboard", {
				value: {
					async writeText() {
						if (!denied) return;
						denied = false;
						throw new DOMException("Denied", "NotAllowedError");
					},
				}
			});
		});

		// ACT - ACTIVATE THE PHONE LINK
		await phone.click();

		// ASSERT - SUPPRESS FEEDBACK FOR THE FAILED WRITE
		await expect(phone).toHaveAttribute("data-activation", /^tel:/);
		await expect(visible).toHaveCount(0);

		// ACT - COPY THE EMAIL AND ADVANCE ONE SECOND
		await email.click();
		await page.clock.runFor(1000);

		// ASSERT - SHOW THE LOCALIZED CONFIRMATION
		await expect(email.locator("output")).toHaveText("Copié");

		// ACT - COPY THE PHONE BEFORE THE PREVIOUS TIMER EXPIRES
		await phone.click();
		await page.clock.runFor(1499);

		// ASSERT - KEEP ONLY THE LATEST CONFIRMATION VISIBLE
		await expect(visible).toHaveText("Copié");
		await expect(email.locator("output")).toBeEmpty();

		// ACT - REACH THE NEW EXPIRATION TIME
		await page.clock.runFor(1);

		// ASSERT - CLEAR THE CONFIRMATION
		await expect(visible).toHaveCount(0);
	});
});

// TEST FOR CONTACT FOCUS AND ALIGNMENT ACROSS HEADER STATES
test("keeps each contact focused and on the same axis as its language", async ({ page }) => {
	// ARRANGE - MEASURE THE PORTRAIT AND LOCATE LANGUAGE CONTROLS AT EACH WIDTH
	for (const width of [320, 390, 1_280]) {
		await page.setViewportSize({ width, height: 844 });
		await page.goto("/fr/");

		const photo = await page.locator("header img").boundingBox();
		const languages = page.locator("header a[hreflang]");

		for (const [index, action] of ["cv", "email", "phone"].entries()) {
			// ARRANGE - PAIR EACH EXPANDED LINK WITH ITS COMPACT ICON
			const link = page.locator(`[data-contact="${action}"]`);
			const icon = page.locator(`#${action}`);

			// ACT - FOCUS THE LINK AND COLLAPSE THE HEADER
			await link.focus();
			await page.evaluate(() => scrollTo({ top: 250, behavior: "instant" }));

			// ASSERT - CHECK FOCUS TRANSFER AND ICON ALIGNMENT
			await expect(icon).toBeFocused();
			expect(await icon.getAttribute("href")).toBe(await link.getAttribute("href"));

			const language = await languages.nth(index).boundingBox();
			const image = await icon.locator("svg").boundingBox();
			if (!language || !image || !photo) throw new Error("Missing header control");

			expect(language.x + language.width / 2).toBeCloseTo(image.x + image.width / 2);
			expect(language.height).toBe(20);
			expect(image.y).toBe(language.y + 24);
			if (width < 640) expect(image.y + image.height).toBe(photo.y + 40);

			// ACT - EXPAND THE HEADER AGAIN
			await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));

			// ASSERT - RESTORE FOCUS TO THE ORIGINAL LINK
			await expect(link).toBeFocused();
		}
	}
});

// TEST FOR KEYBOARD ORDER OF COMPACT CONTACT ACTIONS
test("keeps compact actions in tab order without moving the page", async ({ page, browserName }) => {
	// ARRANGE - LOAD THE PAGE WITH REDUCED MOTION
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/en/");

	// ACT - SCROLL TO THE COMPACT HEADER
	await page.evaluate(() => scrollTo(0, 650));

	// ASSERT - REQUIRE THE COMPACT CV ACTION
	await expect(page.locator("#cv")).toBeVisible();

	// ARRANGE - START FROM THE LAST LANGUAGE LINK
	await page.locator("header a[hreflang=de]").focus();

	for (const id of ["cv", "email", "phone"]) {
		const icon = page.locator(`#${id}`);

		// ACT - ADVANCE TO THE NEXT CONTACT ACTION
		if (browserName === "webkit") await icon.focus();
		else await page.keyboard.press("Tab");

		// ASSERT - VERIFY FOCUS WITHOUT SCROLLING
		await expect(icon).toBeFocused();
		expect(await page.evaluate(() => scrollY)).toBe(650);
	}

	// ACT - ACTIVATE THE FOOTER ARROW BY KEYBOARD
	const arrow = page.locator("footer [data-back-to-top]");
	await arrow.focus();
	await page.keyboard.press("Enter");

	// ASSERT - RETURN FOCUS AND SCROLL POSITION TO THE TOP
	await expect(page.locator("[data-page-top]")).toBeFocused();
	await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});
