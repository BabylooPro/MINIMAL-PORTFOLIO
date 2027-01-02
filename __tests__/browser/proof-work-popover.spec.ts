import { expect } from "@playwright/test";
import { closePage, openPage, test } from "./coverage";
import { expectOverlayStack, pauseClock, revealBelowStickyHeader } from "./helpers";

// TEST FOR LINK ACCESS IN A SHORT WINDOW WITHOUT A MODAL ON HOVER
test("keeps the Proof Work link reachable in a short window without making hover modal", async ({ page }) => {
	// ARRANGE - MEASURE THE TRIGGER AND CONTENT IN A SHORT VIEWPORT
	await page.setViewportSize({ width: 932, height: 430 });
	await page.goto("/fr/");

	const trigger = page.locator("[data-popover-trigger]");
	const panel = page.locator("#proof-work");
	const link = panel.getByRole("link");

	const reachable = () => link.evaluate((anchor) => {
		const { x, y, width, height } = anchor.getBoundingClientRect();
		return [0.1, 0.5, 0.9].every((ratio) => anchor.contains(document.elementFromPoint(x + width * ratio, y + height / 2)));
	});

	const box = await trigger.boundingBox();
	if (!box) throw new Error("Missing Proof Work trigger");

	const x = box.x + box.width / 2;
	const y = box.y + box.height / 2;
	const content = page.locator("main");
	const initial = await content.boundingBox();

	// ACT - MOVE THE POINTER OVER THE TRIGGER
	await page.mouse.move(x, y);

	// ASSERT - SHOW A NONMODAL PANEL WITHOUT MOVING THE CONTENT
	await expect(panel).toBeVisible();
	await expect(page.locator(":modal")).toHaveCount(0);
	expect(await reachable()).toBe(true);

	// ACT - MOVE FROM THE TRIGGER TO THE LINK
	const target = await link.boundingBox();
	if (!target) throw new Error("Missing YouTube link");

	await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 4 });

	// ASSERT - KEEP THE LINK VISIBLE
	await expect(link).toBeVisible();

	// ACT - CLICK THE TRIGGER
	await page.mouse.click(x, y);

	// ASSERT - OPEN A MODAL WITH A REACHABLE LINK
	await expect(page.locator("dialog:modal")).toBeVisible();
	expect(await content.boundingBox()).toEqual(initial);
	expect(await reachable()).toBe(true);
	await expect(panel.getByRole("button")).toBeFocused();

	// ACT - TAB FORWARD
	await page.keyboard.press("Tab");

	// ASSERT - FOCUS THE LINK
	await expect(link).toBeFocused();

	// ACT - TAB BACKWARD
	await page.keyboard.press("Shift+Tab");

	// ASSERT - FOCUS THE CLOSE BUTTON
	await expect(panel.getByRole("button")).toBeFocused();

	// ACT - DISMISS WITH ESCAPE
	await page.keyboard.press("Escape");

	// ASSERT - RESTORE FOCUS AND THE ORIGINAL LAYOUT
	await expect(trigger).toBeFocused();
	await expect(panel).toBeHidden();
	expect(await page.evaluate(() => scrollY)).toBe(0);

	// ACT - REOPEN WITH ENTER
	await page.keyboard.press("Enter");

	// ASSERT - SHOW THE PANEL
	await expect(panel).toBeVisible();

	// ACT - ROTATE TO PORTRAIT
	await page.setViewportSize({ width: 430, height: 932 });

	// ASSERT - CLOSE THE PANEL AFTER THE RESIZE
	await expect(panel).toBeHidden();
	expect(await content.evaluate((element) => element.getBoundingClientRect().width)).toBeLessThan(430);
});

// TEST FOR PLACEMENT ABOVE A TRIGGER WITH SUFFICIENT SPACE
test("opens Proof Work above the trigger when the upper gap fits the panel", async ({ page }) => {
	// ARRANGE - POSITION THE GERMAN TRIGGER BELOW A SUITABLE GAP
	await page.setViewportSize({ width: 932, height: 500 });
	await page.goto("/de/");

	const trigger = page.locator("[data-popover-trigger]");
	await page.locator("#profile .readable").evaluate((summary) => summary.after(summary.cloneNode(true)));

	const box = await trigger.boundingBox();
	if (!box) throw new Error("Missing Proof Work trigger");

	// ACT - CLICK THE TRIGGER AT ITS MEASURED CENTER
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

	// ASSERT - VERIFY THE PANEL FITS ABOVE THE TRIGGER
	const panel = page.locator("#proof-work");
	await expect(panel).toBeVisible();
	await expect(page.locator(":modal")).toHaveCount(0);
	expect(await panel.evaluate((element) => {
		const box = element.getBoundingClientRect();
		const top = document.querySelector("[data-popover-trigger]")?.getBoundingClientRect().top;
		const header = document.querySelector("header")?.getBoundingClientRect().bottom;

		return header !== undefined && top !== undefined && box.top > header && box.bottom < top;
	})).toBe(true);
});

// TEST FOR MOBILE POPOVER STACKING AND FOCUS RESTORATION
test("keeps the mobile Proof Work popover above the sticky header and restores focus", async ({ page }) => {
	// ARRANGE - POSITION THE TRIGGER BELOW THE STICKY HEADER
	await page.setViewportSize({ width: 390, height: 250 });
	await page.goto("/en/");

	const trigger = page.locator("[data-popover-trigger]");
	await revealBelowStickyHeader(trigger);

	// ACT - OPEN THE MOBILE POPOVER
	await trigger.click();

	// ASSERT - VERIFY ACCESSIBLE STATE, BORDERS AND BACKDROP
	const popover = page.locator("#proof-work");
	const closeButton = popover.getByRole("button", { name: "Close" });

	await expect(trigger).toHaveAttribute("aria-expanded", "true");
	await expect(popover).toBeVisible();
	await expect(popover).not.toHaveAttribute("role", /.+/);
	await expect(popover).not.toHaveAttribute("aria-label", /.+/);
	await expect(trigger).toHaveAttribute("aria-label", "About Proof of Work");
	await expect(popover).toHaveCSS("border-left-width", "1px");
	await expect(popover).toHaveCSS("border-right-width", "1px");
	await expect(page.locator("[data-popover-backdrop]")).toBeVisible();

	// ASSERT - CHECK THE BACKDROP LAYER AND OVERLAP WITH THE HEADER
	expect(
		await page.evaluate(() => {
			const backdrop = document.querySelector<HTMLElement>("[data-popover-backdrop]");
			const activeCard = document.querySelector<HTMLElement>("[data-proof-work-active-card]");
			if (!backdrop || !activeCard) throw new Error("The Proof Work backdrop and active card must be rendered.");

			return { blurLayer: getComputedStyle(backdrop).zIndex, activeCard: getComputedStyle(activeCard).zIndex };
		}),
	).toEqual({ blurLayer: "20", activeCard: "10" });

	expect(
		await page.evaluate(() => {
			const header = document.querySelector<HTMLElement>("[data-page-header-shell]");
			const panel = document.querySelector<HTMLElement>("#proof-work");
			if (!header || !panel) throw new Error("The header and Proof Work popover must be rendered.");

			const headerBox = header.getBoundingClientRect();
			const panelBox = panel.getBoundingClientRect();
			const left = Math.max(headerBox.left, panelBox.left);
			const right = Math.min(headerBox.right, panelBox.right);
			const top = Math.max(headerBox.top, panelBox.top);
			const bottom = Math.min(headerBox.bottom, panelBox.bottom);

			if (right <= left || bottom <= top) throw new Error("The mobile popover must overlap the sticky header in this test.");

			const topmostElement = document.elementFromPoint(left + (right - left) / 2, top + (bottom - top) / 2);

			return Boolean(topmostElement && panel.contains(topmostElement));
		}),
	).toBe(true);

	// ACT - READ THE PANEL AND TRIGGER STACKING LEVELS
	const stacking = await popover.evaluate((panel) => ({
		panel: getComputedStyle(panel).zIndex,
		trigger: getComputedStyle(panel.parentElement as HTMLElement).zIndex,
	}));

	// ASSERT - KEEP THE PANEL ABOVE ITS TRIGGER
	expect(stacking).toEqual({ panel: "50", trigger: "auto" });

	// ACT - FOCUS THE CLOSE BUTTON
	await closeButton.focus();

	// ASSERT - RETAIN FOCUS ON THE BUTTON
	await expect(closeButton).toBeFocused();

	// ACT - MOVE FOCUS TO THE LINK
	await popover.locator("a").focus();

	// ASSERT - KEEP THE LINK FOCUSABLE
	await expect(popover.locator("a")).toBeFocused();

	// ACT - DISMISS WITH ESCAPE
	await page.keyboard.press("Escape");

	// ASSERT - HIDE THE PANEL AND RESTORE TRIGGER FOCUS
	await expect(popover).toBeHidden();
	await expect(trigger).toBeFocused();
	await expect(trigger).toHaveAttribute("aria-expanded", "false");
});

// TEST FOR SELECTIVE HEADER BLUR BEHIND A TOUCH POPOVER
test("blurs only the header details behind the touch Proof Work popover backdrop", async ({ page }) => {
	// ARRANGE - LOCATE THE MOBILE TRIGGER AND HEADER BACKDROP
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/en/");

	const trigger = page.locator("[data-popover-trigger]");
	const headerBackdrop = page.locator("[data-header-details-backdrop]");

	// ASSERT - START WITH THE BACKDROP HIDDEN
	await expect(headerBackdrop).toBeHidden();

	// ARRANGE - RECORD THE IDENTITY POSITION WITH THE TRIGGER IN VIEW
	await revealBelowStickyHeader(trigger);

	const identity = page.locator("[data-header-identity]");
	const initialBox = await identity.boundingBox();

	// ACT - OPEN THE TOUCH POPOVER
	await trigger.click();

	// ASSERT - BLUR ONLY THE HEADER DETAILS WITHOUT SHIFTING THE IDENTITY
	await expect(page.locator("#proof-work")).toBeVisible();

	await expect(headerBackdrop).toBeVisible();
	expect(await identity.boundingBox()).toEqual(initialBox);
	await expect(headerBackdrop).toHaveCSS("backdrop-filter", "blur(8px)");
	await expect(page.locator("[data-popover-backdrop]")).toHaveCSS("backdrop-filter", "blur(8px)");
	await expect(page.locator("[data-header-scroll-content]")).toHaveCSS("filter", "none");

	expect(
		await page.evaluate(() => {
			const backdrop = document.querySelector<HTMLElement>("[data-header-details-backdrop]");
			const details = document.querySelector<HTMLElement>("[data-header-scroll-content]");
			const header = document.querySelector<HTMLElement>("[data-page-header]");
			const identity = document.querySelector<HTMLElement>("[data-header-identity]");
			if (!backdrop || !details || !header || !identity)
				throw new Error("The header details backdrop, details, shell and identity must be rendered.");

			const backdropBox = backdrop.getBoundingClientRect();
			const detailsBox = details.getBoundingClientRect();

			return {
				startsAtDetails: backdropBox.top === detailsBox.top,
				coversDetails: backdropBox.bottom >= detailsBox.bottom,
				bleedsSideways: backdropBox.left < detailsBox.left && backdropBox.right > detailsBox.right,
				keepsIdentitySharp: backdropBox.top >= identity.getBoundingClientRect().bottom,
				staysInsideHeader: backdropBox.bottom <= header.getBoundingClientRect().bottom,
			};
		}),
	).toEqual({ startsAtDetails: true, coversDetails: true, bleedsSideways: true, keepsIdentitySharp: true, staysInsideHeader: true });

	// ACT - DISMISS THE POPOVER
	await page.keyboard.press("Escape");

	// ASSERT - REMOVE THE HEADER BACKDROP
	await expect(headerBackdrop).toBeHidden();
});

// TEST FOR SHARP HEADER DETAILS BEHIND A DESKTOP POPOVER
test("keeps the header details sharp behind the desktop Proof Work popover", async ({ page }) => {
	// ARRANGE - LOAD THE DESKTOP LAYOUT
	await page.setViewportSize({ width: 1_280, height: 800 });
	await page.goto("/en/");

	// ACT - OPEN THE PROOF WORK PANEL
	await page.locator("[data-popover-trigger]").click();

	// ASSERT - KEEP THE HEADER BACKDROP HIDDEN
	await expect(page.locator("#proof-work")).toBeVisible();
	await expect(page.locator("[data-header-details-backdrop]")).toBeHidden();
});

// TEST FOR LOCALIZED CLOSE LABELS
test("localizes the Proof Work popover close action", async ({ page }) => {
	// ARRANGE - PAIR EACH LOCALE WITH ITS EXPECTED LABEL
	for (const [locale, closeLabel] of [["en", "Close"], ["fr", "Fermer"], ["de", "Schliessen"]] as const) {
		// ACT - OPEN THE LOCALIZED PAGE
		await page.goto(`/${locale}/`);

		// ASSERT - VERIFY THE ACCESSIBLE CLOSE LABEL
		await expect(page.locator("[data-popover-close]")).toHaveAttribute("aria-label", closeLabel);
	}
});

// TEST FOR TEMPORARY AND PINNED DESKTOP POPOVERS
test("temporarily shows the desktop Proof Work popover on hover and pins it on click", async ({ page }) => {
	// ARRANGE - LOCATE THE DESKTOP PANEL AND CONTROL HOVER TIMING
	await page.setViewportSize({ width: 1_280, height: 800 });
	await page.goto("/en/");

	const trigger = page.locator("[data-popover-trigger]");
	const popover = page.locator("#proof-work");

	await pauseClock(page);

	// ACT - HOVER OVER THE TRIGGER
	await trigger.hover();

	// ASSERT - SHOW THE TEMPORARY PANEL
	await expect(popover).toBeVisible();

	// ACT - MOVE ONTO THE PANEL AND WAIT
	await popover.hover();
	await page.clock.fastForward(200);

	// ASSERT - KEEP THE VIDEO LINK VISIBLE
	await expect(popover.getByRole("link", { name: "YouTube" })).toHaveAttribute("href", /youtube\.com\//);

	// ACT - LEAVE THE PANEL FOR THE DISMISSAL DELAY
	await page.mouse.move(0, 0);
	await page.clock.fastForward(150);

	// ASSERT - HIDE THE TEMPORARY PANEL
	await expect(popover).toBeHidden();

	// ACT - HOVER OVER THE TRIGGER AGAIN
	await trigger.hover();
	await page.clock.fastForward(300);

	// ASSERT - REOPEN THE PANEL
	await expect(popover).toBeVisible();

	// ACT - PIN THE PANEL AND MOVE AWAY
	await trigger.click();
	await page.mouse.move(0, 0);
	await page.clock.fastForward(400);

	// ASSERT - KEEP THE PINNED PANEL VISIBLE
	await expect(popover).toBeVisible();

	// ACT - CLICK THE TRIGGER AGAIN
	await trigger.click();
	await page.clock.fastForward(400);

	// ASSERT - CLOSE THE PINNED PANEL
	await expect(popover).toBeHidden();

	// ACT - REOPEN AND CLICK OUTSIDE
	await trigger.click();
	await page.mouse.click(0, 0);

	// ASSERT - DISMISS THE PANEL
	await expect(popover).toBeHidden();

	// ACT - ACTIVATE THE FOCUSED TRIGGER WITH ENTER
	await trigger.focus();
	await page.keyboard.press("Enter");

	// ASSERT - OPEN THE KEYBOARD PANEL
	await expect(popover).toBeVisible();

	// ACT - PRESS ESCAPE FROM THE LINK
	await popover.getByRole("link").focus();
	await page.keyboard.press("Escape");

	// ASSERT - RETURN FOCUS TO THE TRIGGER
	await expect(trigger).toBeFocused();
	await expect(popover).toBeHidden();

	// ACT - REOPEN BY CLICK
	await trigger.click();

	// ASSERT - CHECK DESKTOP SEMANTICS AND STACKING
	await expect(trigger).not.toHaveAttribute("aria-haspopup", /.+/);
	await expect(trigger).toHaveAttribute("aria-expanded", "true");
	await expect(popover.getByRole("button", { name: "Close" })).toBeHidden();

	await expectOverlayStack(page, "#proof-work");
});

// TEST FOR TOUCH POPOVER BOUNDS WITHIN THE CONTENT COLUMN
test("keeps the touch Proof Work popover inside the content column", async ({ browser }) => {
	// ARRANGE - OPEN A TOUCH PAGE AND REVEAL THE TRIGGER
	const context = await browser.newContext({
		hasTouch: true,
		isMobile: true,
		viewport: { width: 1_024, height: 768 },
	});

	const page = await openPage(context);

	await page.goto("/en/");

	const trigger = page.locator("[data-popover-trigger]");
	await revealBelowStickyHeader(trigger);

	// ACT - ACTIVATE THE TRIGGER
	await trigger.click();

	// ASSERT - CHECK THE VISIBLE TOUCH PANEL
	const popover = page.locator("#proof-work");
	await expect(popover).toBeVisible();
	await expect(popover.getByRole("button", { name: "Close" })).toBeVisible();

	// ACT - CLICK OUTSIDE THE PANEL
	await page.mouse.click(8, 700);

	// ASSERT - DISMISS THE OVERLAY
	await expect(popover).toBeHidden();
	await expect(trigger).toHaveAttribute("aria-expanded", "false");

	// ACT - FOCUS THE TRIGGER AND OPEN IT AGAIN
	await trigger.focus();
	await trigger.click();

	// ASSERT - CHECK PANEL VISIBILITY AND COLUMN BOUNDS
	await expect(popover).toBeVisible();

	const bounds = await popover.evaluate((element) => {
		const { left, right, width } = element.getBoundingClientRect();
		return { left, right, viewportWidth: window.innerWidth, width };
	});

	expect(bounds.width).toBeLessThanOrEqual(384);
	expect(bounds.left).toBeGreaterThanOrEqual(16);
	expect(bounds.right).toBeLessThanOrEqual(bounds.viewportWidth - 16);

	await closePage(page);
});

// TEST FOR FOCUS CONTAINMENT IN THE MOBILE DIALOG
test("keeps Tab and Shift+Tab inside the mobile Proof Work dialog", async ({ page }) => {
	// ARRANGE - OPEN EACH MOBILE LAYOUT AND LOCATE THE TRIGGER
	for (const width of [320, 390]) {
		await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
		await page.goto("/en/");

		const trigger = page.locator("[data-popover-trigger]");

		// ACT - ACTIVATE THE DIALOG
		await trigger.click();

		// ARRANGE - RECORD THE FOCUS TARGETS AND SCROLL POSITION
		const dialog = page.getByRole("dialog", { name: "Proof of Work" });
		const close = dialog.getByRole("button", { name: "Close" });
		const link = dialog.getByRole("link");
		const position = await page.evaluate(() => scrollY);

		// ASSERT - FOCUS THE CLOSE BUTTON INITIALLY
		await expect(close).toBeFocused();

		for (const key of ["Tab", "Shift+Tab"]) {
			// ACT - TAB IN THE SELECTED DIRECTION
			await page.keyboard.press(key);

			// ASSERT - MOVE FOCUS TO THE LINK
			await expect(link).toBeFocused();

			// ACT - REPEAT THE SAME KEY
			await page.keyboard.press(key);

			// ASSERT - CYCLE BACK TO THE CLOSE BUTTON
			await expect(close).toBeFocused();
		}

		// ACT - PRESS ESCAPE
		await page.keyboard.press("Escape");

		// ASSERT - RESTORE TRIGGER FOCUS AND SCROLL POSITION
		await expect(trigger).toBeFocused();
		expect(await page.evaluate(() => scrollY)).toBe(position);
	}
});
