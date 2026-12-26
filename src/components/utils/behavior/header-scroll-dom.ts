import { interpolate, progressBetween, smoothstep } from "@/src/components/utils/behavior/header-scroll-state";

let backToTop: HTMLAnchorElement | null = null;

let collapsible: HTMLElement | null = null;
let collapsibleContent: HTMLElement | null = null;
let collapsibleHeight = 0;

let compactIdentity: HTMLElement | null = null;
let compactIdentityHeight = 0;

let footer: HTMLElement | null = null;
let header: HTMLElement | null = null;

let identity: HTMLElement | null = null;
let identityHeight = 0;
let identityTransition: HTMLElement | null = null;

let initialPaddingBottom = 0;
let initialPaddingTop = 0;

let pageTop: HTMLElement | null = null;

export function queryScrollStateElements(): void {
	backToTop = document.querySelector<HTMLAnchorElement>("[data-back-to-top]");
	collapsible = document.querySelector<HTMLElement>("[data-header-scroll-hidden]");
	collapsibleContent = collapsible?.querySelector<HTMLElement>("[data-header-scroll-content]") ?? null;
	compactIdentity = document.querySelector<HTMLElement>("[data-header-compact-identity]");
	footer = document.querySelector<HTMLElement>("[data-page-footer]");
	header = document.querySelector<HTMLElement>("[data-page-header]");
	identity = document.querySelector<HTMLElement>("[data-header-identity]");
	identityTransition = document.querySelector<HTMLElement>("[data-header-identity-transition]");
	pageTop = document.querySelector<HTMLElement>("[data-page-top]");
}

export function observeHeaderElements(observer: ResizeObserver): void {
	if (identity) observer.observe(identity);
	if (compactIdentity) observer.observe(compactIdentity);
	if (collapsibleContent) observer.observe(collapsibleContent);
}

export function bindBackToTop(): void {
	backToTop?.addEventListener("click", (event) => {
		if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

		event.preventDefault();
		scrollTo(0, 0);
		requestAnimationFrame(() => {
			pageTop?.focus({ preventScroll: true });
			scrollTo(0, 0);
		});
	});
}

export function updateBackToTopVisibility(): void {
	backToTop?.toggleAttribute("hidden", scrollY === 0);
}

export function measureHeaderElements(): void {
	if (!header || !identity || !compactIdentity || !collapsibleContent || !collapsible) return;

	header.style.removeProperty("padding");
	const style = getComputedStyle(header);
	initialPaddingTop = Number.parseFloat(style.paddingTop);
	initialPaddingBottom = Number.parseFloat(style.paddingBottom);
	identityHeight = identity.getBoundingClientRect().height;
	compactIdentityHeight = compactIdentity.getBoundingClientRect().height;
	collapsibleHeight = collapsibleContent.getBoundingClientRect().height;

	// Reserve the expanded height so the sticky header can shrink without moving the page.
	const height = initialPaddingTop + identityHeight + collapsibleHeight + initialPaddingBottom + Number.parseFloat(style.borderBottomWidth);
	pageTop?.parentElement?.style.setProperty("--header-height", `${height}px`);
	collapsible.style.setProperty("--header-details-height", `${collapsibleHeight}px`);
}

export function updateCollapsibleElements(progress: number): void {
	if (!collapsible) return;

	const remaining = 1 - progress;

	collapsible.style.height = `${collapsibleHeight * remaining}px`;
	collapsible.style.opacity = remaining as unknown as string;
	collapsible.toggleAttribute("inert", progress === 1);
}

export function updateHeaderIdentity(progress: number): void {
	if (!identity || !compactIdentity || !identityTransition || !identityHeight || !compactIdentityHeight) return;

	const morphProgress = smoothstep(progressBetween(progress, 0.65, 0.9));

	identityTransition.style.height = `${interpolate(identityHeight, compactIdentityHeight, morphProgress)}px`;
	identityTransition.style.setProperty("--header-morph", morphProgress as unknown as string);
	identity.style.opacity = (1 - progressBetween(progress, 0.95, 1)) as unknown as string;
	compactIdentity.style.opacity = progressBetween(progress, 0.9, 0.95) as unknown as string;
}

export function resetHeaderIdentityStyles(): void {
	identityTransition?.style.removeProperty("height");
	identityTransition?.style.removeProperty("--header-morph");
	identity?.style.removeProperty("opacity");
	compactIdentity?.style.removeProperty("opacity");
}

export function resetCollapsibleElements(): void {
	collapsible?.style.removeProperty("height");
	collapsible?.style.removeProperty("opacity");
	collapsible?.removeAttribute("data-collapsed");
	collapsible?.removeAttribute("inert");
}

export function updateMobileScrollState(): void {
	const detailsCollapsed = scrollY > 24;

	header?.toggleAttribute("data-scrolled", scrollY > 0);

	collapsible?.toggleAttribute("data-collapsed", detailsCollapsed);
	collapsible?.toggleAttribute("inert", detailsCollapsed);
}

export function resetDesktopHeaderStyles(): void {
	header?.removeAttribute("data-fully-compact");
	footer?.removeAttribute("data-expanded");
	header?.style.removeProperty("padding");
}

export function updateDesktopScrollState(progress: number, isAtPageBottom: boolean): void {
	header?.toggleAttribute("data-scrolled", progress > 0);
	header?.toggleAttribute("data-fully-compact", progress === 1);
	footer?.toggleAttribute("data-expanded", isAtPageBottom);

	if (!header) return;

	header.style.paddingTop = `${interpolate(initialPaddingTop, 16, progress)}px`;
	header.style.paddingBottom = `${interpolate(initialPaddingBottom, 16, progress)}px`;
}

export function markCollapsibleElementsReady(): void {
	collapsible?.setAttribute("data-ready", "");
}
