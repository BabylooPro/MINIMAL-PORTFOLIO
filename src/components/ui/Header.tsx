import { Container } from "@/src/components/ui/Container";
import { LanguageSwitcher } from "@/src/components/ui/LanguageSwitcher";

import { getLocalePath, type LegalPageId, type Locale } from "@/src/lib/i18n/config";
import type { Messages } from "@/src/lib/i18n/messages/types";
import { getMediaUrl } from "@/src/lib/media-origin";
import type { Portfolio } from "@/src/types/portfolio";

import { isExternalHttpLink } from "@/src/utils/isExternalHttpLink";

type HeaderProps = {
	currentLocale: Locale;
	labels: Pick<Messages["labels"], "copied" | "downloadCv" | "email" | "languageSwitcher" | "phone">;
	page?: LegalPageId;
	portfolio: Pick<Portfolio, "name" | "jobTitle" | "sport" | "roleAliases" | "location" | "links">;
	usePageHeading?: boolean;
};

function hideUntilFound(element: HTMLElement | null): void {
	if (element) element.hidden = "until-found";
}

const icons = {
	cv: "M12 3v12m-6-6 6 6 6-6M3 15v5h18v-5",
	email: "M2 5h20v14H2zM2 6l10 7L22 6",
	phone: "M3 3h5l2 5-3 3q2 4 6 6l3-3 5 2v5C11 22 2 13 3 3Z",
};

function ContactIcon({ icon }: Readonly<{ icon: keyof typeof icons }>) {
	return (
		<svg aria-hidden="true" className="pointer-events-none size-4" fill="none" viewBox="0 0 24 24">
			<path d={icons[icon]} stroke="currentColor" strokeWidth="1.75" />
		</svg>
	);
}

function CopyFeedback({ compact = false }: Readonly<{ compact?: boolean }>) {
	return (
		<output
			className={[
				// PLACEMENT
				"pointer-events-none absolute z-50 w-max print:hidden",
				compact ? "top-full right-0 mt-1" : "bottom-full left-1/2 mb-1 -translate-x-1/2",
				// CONFIRMATION
				"bg-(--foreground-color) text-(--background-color) text-sm font-normal not-empty:px-2 not-empty:py-1",
			].join(" ")}
		/>
	);
}

export function Header({ currentLocale, labels, page, portfolio, usePageHeading = true }: Readonly<HeaderProps>) {
	const IdentityHeading = usePageHeading ? "h1" : "p";
	const contactLinks = portfolio.links.filter((link) => !isExternalHttpLink(link.href)).map((link) => ({
		...link,
		icon: link.href.startsWith("mailto:") ? "email" as const : "phone" as const,
	}));
	const cv = { href: getMediaUrl("/CV_Developer_Max_Remy.pdf"), icon: "cv" as const, label: labels.downloadCv };
	const profileLinks = portfolio.links.filter((link) => isExternalHttpLink(link.href));
	const { city, canton, country } = portfolio.location;

	return (
		<div
			className={[
				// STICKY POSITION AND PRINT
				"pointer-events-none sticky top-0 z-40 print:static",
				// RESPONSIVE SPACING
				"[--scroll:0]",
				// RESERVED HEADER HEIGHT
				"print:h-auto!",
			].join(" ")}
			data-header-space
		>
			<header
				className={[
					// BASE
					"pointer-events-auto relative z-40 bg-(--background-color)",
					// SAFE AREA
					"pt-[env(safe-area-inset-top)]",
					// PRINT
					"print:static",
				].join(" ")}
				data-page-top
				data-page-header-shell
				data-page-header
				data-copied={labels.copied}
				tabIndex={-1}
			>
				<Container>
					<div
						className={[
							// SCROLL BORDER
							"border-b border-[color-mix(in_srgb,var(--muted-color)_calc(var(--scroll)*100%),transparent)]",
							// INITIAL SCROLL STATE
							"[--morph:var(--scroll)] motion-reduce:[--morph:round(var(--scroll),1)]",
							// COLLAPSIBLE PADDING
							"py-3 sm:pt-[calc(2.5rem-1.5rem*var(--scroll))] sm:pb-4",
						].join(" ")}
					>
						<div className="relative">
							<div
								className={[
									// IDENTITY LAYOUT
									"min-w-0",
									// DESKTOP COLLAPSE HEIGHT
									"sm:h-[min(4.5rem,6.5rem-4rem*var(--morph))]",
									// MOBILE IDENTITY GRID
									"max-sm:grid max-sm:grid-cols-[auto_1fr] max-sm:gap-x-3 max-sm:mr-25",
									// DESKTOP IDENTITY TRANSITION
									"sm:relative",
								].join(" ")}
								data-header-identity
							>
								<div
									className={[
										// LAYOUT
										"flex items-center gap-3",
										// TYPOGRAPHY
										"text-3xl leading-none font-semibold tracking-tight text-(--foreground-color)",
										// MOBILE GRID
										"max-sm:contents",
									].join(" ")}
								>
									<a
										href={getLocalePath(currentLocale)}
										aria-label={portfolio.name}
										className={[
											// AVATAR SIZE AND PLACEMENT
											"size-10 max-sm:row-span-2",
											// DESKTOP TRANSITION
											"shrink-0",
										].join(" ")}
									>
										<img src="/myface.jpg" alt="" className="size-full object-cover" />
									</a>
									<IdentityHeading
										className={[
											// MOBILE NAME
											"max-sm:text-xl max-sm:leading-5",
											// DESKTOP POSITION AND SCALE
											"sm:origin-top-left sm:[translate:0_calc(var(--morph)*-0.3125rem)] sm:scale-[calc(1-var(--morph)/3)]",
										].join(" ")}
										data-header-morph="name"
									>
										{portfolio.name}
									</IdentityHeading>
								</div>

								<p
									className={[
										// MOBILE ROLE
										"font-semibold group max-sm:has-[[hidden]]:grid items-start max-sm:text-sm max-sm:wrap-anywhere",
										"[&>[data-role][hidden=until-found]]:pointer-events-none",
										// FADE STATE
										"data-role-fading:opacity-0 data-role-fading:-translate-y-0.5",
										// FADE TRANSITION
										"max-sm:motion-safe:transition-[color,opacity,translate] max-sm:motion-safe:duration-100",
										// DESKTOP ROLE
										"sm:mt-2 sm:leading-[1.42] sm:origin-top-left",
										// COMPACT POSITION AND SCALE
										"sm:transform-[translate(min(3.25rem,var(--morph)*6.5rem),min(0px,(0.5-var(--morph))*3.5rem))_scale(calc(1-var(--morph)/8))]",
									].join(" ")}
									id="role"
									data-mobile-role-rotator
									data-header-morph="role"
								>
									<span data-role className="max-sm:[grid-area:1/1] max-sm:[contain-intrinsic-block-size:auto_none] not-[[hidden]]:h-auto!">{portfolio.jobTitle}</span>
									<span className="has-[+span:active]:select-none max-sm:whitespace-pre-wrap max-sm:group-has-[[hidden]]:hidden"> | </span>
									<span data-role className="max-sm:[grid-area:1/1] max-sm:self-center" data-until-found="" ref={hideUntilFound}>{portfolio.sport}</span>
								</p>
							</div>

							<div
								className={[
									// DESKTOP COMPACT IDENTITY LAYOUT
									"absolute top-0 right-0 z-10 print:hidden",
									// COMPACT TRANSITION
									"text-(--muted-color)",
								].join(" ")}
							>
								<LanguageSwitcher
									currentLocale={currentLocale}
									label={labels.languageSwitcher}
									{...(page ? { page } : {})}
								/>
								<div className="mt-1 flex gap-2.5" data-header-actions>
									{[cv, ...contactLinks].map(({ icon, href, label }) => (
										<a
											key={href}
											id={icon}
											href={href}
											aria-label={icon === "cv" ? label : labels[icon]}
											className={[
												"relative flex w-6 justify-center inert:invisible",
												"after:absolute after:-inset-x-1.25 after:-top-0.5 after:-bottom-3",
												"[:hover,:focus-visible,:active]:bg-(--foreground-color) [:hover,:focus-visible,:active]:text-(--background-color)",
											].join(" ")}
											inert
										>
											<ContactIcon icon={icon} />
											{icon !== "cv" && <CopyFeedback compact />}
										</a>
									))}
								</div>
							</div>
						</div>

						<p className="text-sm" aria-hidden="true" data-until-found="" data-role ref={hideUntilFound}>
							{portfolio.roleAliases}, Full-Stack, Full Stack
						</p>
						<div className="relative">
							<div
								className={[
									// COLLAPSIBLE CONTAINER
									"grid items-start [&[style]>*]:row-start-1",
									// DESKTOP LAYOUT
									"sm:grid-cols-[1fr_auto] max-sm:*:col-start-1",
									// DESKTOP COLLAPSED HEIGHT AND OPACITY
									"supports-[content-visibility:hidden]:*:[[hidden]]:block supports-[content-visibility:hidden]:*:[[hidden]]:[content-visibility:hidden]",
									// MOBILE MEASURED HEIGHT
									"max-sm:text-sm",
									// MOBILE COLLAPSED STATE
									"[&_a]:underline [&_a]:underline-offset-2",
									// MOBILE TRANSITION
									"[&_a:hover]:text-(--foreground-color)",
									// PRINT
									"print:overflow-visible",
								].join(" ")}
								id="contacts"
								data-header-scroll-content
							>
								<div className="col-span-full">
									<p className="max-sm:pt-4">{city}, {canton}, {country}</p>
								</div>
								<div className="col-start-1">
									<p className="flex flex-wrap gap-x-4 pt-4">
										{contactLinks.map(({ href, label, icon }) => (
											<a key={href} data-contact={icon} aria-label={`${labels[icon]}: ${label}`} className="relative" href={href}>
												{label}<CopyFeedback />
											</a>
										))}
									</p>
								</div>
								<div className="col-span-full">
									<p className="flex flex-wrap gap-x-4 pt-1 text-sm text-(--muted-color)">
										{profileLinks.map(({ href, label }) => (
											<a key={href} href={href} rel="noreferrer" target="_blank">{label}</a>
										))}
									</p>
								</div>
								<div className="sm:col-start-2 sm:row-start-2">
									<p className="pt-1 sm:pt-4">
										<a data-contact="cv" className="font-semibold" href={cv.href}>
											{cv.label}
										</a>
									</p>
								</div>
							</div>

							<div
								aria-hidden="true"
								className={[
									// BACKDROP OVER HEADER DETAILS ONLY
									"pointer-events-none absolute hidden [backdrop-filter:blur(8px)]",
									// BLEED FOR BLUR
									"-inset-x-6 top-0 -bottom-3 sm:-inset-x-8 sm:-bottom-4",
									// SHOWN WHEN BLUR
									"[html:has(:modal)_&]:block",
								].join(" ")}
								data-header-details-backdrop
							/>
						</div>
					</div>
				</Container>
			</header>
		</div>
	);
}
