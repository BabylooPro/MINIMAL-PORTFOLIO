import { Container } from "@/src/components/ui/Container";
import { LanguageSwitcher } from "@/src/components/ui/LanguageSwitcher";

import { getLocalePath, type LegalPageId, type Locale } from "@/src/lib/i18n/config";
import type { Messages } from "@/src/lib/i18n/messages/types";
import { getMediaUrl } from "@/src/lib/media-origin";
import type { Portfolio } from "@/src/types/portfolio";

import { isExternalHttpLink } from "@/src/utils/isExternalHttpLink";

type HeaderProps = {
	currentLocale: Locale;
	labels: Pick<Messages["labels"], "downloadCv" | "email" | "languageSwitcher" | "phone">;
	page?: LegalPageId;
	portfolio: Pick<Portfolio, "name" | "role" | "location" | "links">;
	usePageHeading?: boolean;
};

function getContactLinkLabel(link: Portfolio["links"][number], labels: HeaderProps["labels"]) {
	if (link.href.startsWith("mailto:")) return `${labels.email}: ${link.label}`;
	if (link.href.startsWith("tel:")) return `${labels.phone}: ${link.label}`;
	return undefined;
}

export function Header({ currentLocale, labels, page, portfolio, usePageHeading = true }: Readonly<HeaderProps>) {
	const IdentityHeading = usePageHeading ? "h1" : "p";
	const contactLinks = portfolio.links.filter((link) => !isExternalHttpLink(link.href));
	const mobileRoles = portfolio.role.split("|").map((role) => role.trim()).filter(Boolean);
	const profileLinks = portfolio.links.filter((link) => isExternalHttpLink(link.href));

	return (
		<div
			className={[
				// STICKY POSITION AND PRINT
				"pointer-events-none sticky top-0 z-40 print:static",
				// RESPONSIVE SPACING
				"[--header-top:0.75rem] [--header-bottom:0.75rem] sm:[--header-top:2.5rem] sm:[--header-bottom:2.25rem]",
				// RESERVED HEADER HEIGHT
				"[@media_screen]:h-[calc(env(safe-area-inset-top)+var(--header-top)+var(--identity-height)+var(--header-details-height)+var(--header-bottom)+1px)]",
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
				tabIndex={-1}
			>
				<Container>
					<div
						className={[
							// SCROLL BORDER
							"border-b border-transparent [transition:border-color_150ms_ease] data-scrolled:border-(--border-color)",
							// INITIAL SCROLL STATE
							"[--header-progress:0] [--header-morph:0]",
							// COLLAPSIBLE PADDING
							"pt-[calc(var(--header-top)+(16px-var(--header-top))*var(--header-progress))]",
							"pb-[calc(var(--header-bottom)+(16px-var(--header-bottom))*var(--header-progress))]",
						].join(" ")}
						data-page-header
					>
						<div className="relative flex items-start justify-between gap-4">
							<div
								className={[
									// IDENTITY LAYOUT
									"min-w-0 flex-1 sm:relative sm:overflow-hidden sm:will-change-[height]",
									// DESKTOP COLLAPSE HEIGHT
									"sm:h-[calc(var(--identity-height)+(3rem-var(--identity-height))*var(--header-morph))]",
								].join(" ")}
								data-header-identity-transition
							>
								<div
									className={[
										// MOBILE IDENTITY GRID
										"max-sm:grid max-sm:min-h-10 max-sm:grid-cols-[auto_minmax(0,1fr)] max-sm:gap-x-3",
										// DESKTOP IDENTITY TRANSITION
										"sm:opacity-[calc((1-var(--header-progress))*20)] sm:will-change-[opacity,transform]",
									].join(" ")}
									data-header-identity
								>
									<IdentityHeading
										className={[
											// LAYOUT
											"flex items-center gap-3",
											// TYPOGRAPHY
											"text-3xl font-semibold tracking-tight text-(--foreground-color)",
											// MOBILE GRID
											"max-sm:contents",
										].join(" ")}
									>
										<a
											href={getLocalePath(currentLocale)}
											className={[
												// AVATAR SIZE AND PLACEMENT
												"size-10 max-sm:row-span-2",
												// DESKTOP TRANSITION
												"sm:[translate:0_calc(var(--header-morph)*0.5rem)]",
											].join(" ")}
											data-header-morph="avatar"
										>
											<span className="sr-only">{portfolio.name}</span>

											<img
												src="/myface.jpg"
												alt=""
												aria-hidden="true"
												className="size-full object-cover"
											/>
										</a>

										<span
											className={[
												// MOBILE NAME
												"max-sm:place-self-start max-sm:text-xl max-sm:leading-6",
												// DESKTOP POSITION AND SCALE
												"sm:origin-left sm:[translate:0_calc(var(--header-morph)*-0.125rem)] sm:[scale:calc(1-var(--header-morph)/3)]",
											].join(" ")}
											data-header-morph="name"
										>
											{portfolio.name}
										</span>
									</IdentityHeading>

									<p
										className={[
											// MOBILE ROLE
											"self-end text-balance text-sm font-medium sm:hidden",
											// FADE STATE
											"max-sm:data-role-fading:opacity-0",
											// FADE TRANSITION
											"max-sm:motion-safe:transition-opacity max-sm:motion-safe:duration-500",
										].join(" ")}
										data-mobile-role-rotator
									>
										<span className="sr-only">
											{portfolio.role}
										</span>

										{mobileRoles.map((role, index) => (
											<span
												aria-hidden="true"
												className="show-without-motion motion-reduce:[&+&]:before:content-['_|_']"
												data-mobile-role
												hidden={index > 0}
												key={role}
											>
												{role}
											</span>
										))}
									</p>

									<p
										className={[
											// DESKTOP ROLE
											"mt-2 hidden font-medium text-(--foreground-color) sm:block sm:pb-1 sm:origin-[0_0.75rem]",
											// COMPACT POSITION AND SCALE
											"sm:[translate:calc(var(--header-morph)*3.25rem)_calc(var(--header-morph)*-1.1875rem)] sm:[scale:calc(1-var(--header-morph)/8)]",
										].join(" ")}
										data-header-morph="role"
									>
										{portfolio.role}
									</p>
								</div>

								<div
									aria-hidden="true"
									className={[
										// DESKTOP COMPACT IDENTITY LAYOUT
										"pointer-events-none absolute inset-x-0 top-0 hidden h-12 grid-cols-[auto_minmax(0,1fr)] grid-rows-2 gap-x-3 pb-2 sm:grid",
										// COMPACT TRANSITION
										"[translate:0_0.5rem] opacity-[calc((var(--header-progress)-0.9)*20)] will-change-[opacity,transform]",
									].join(" ")}
									data-header-compact-identity
								>
									<div className="size-10 row-span-2">
										<img
											src="/myface.jpg"
											alt=""
											aria-hidden="true"
											className="size-full object-cover"
										/>
									</div>

									<div className="row-span-2 grid min-w-0 grid-rows-2">
										<p className="text-(--foreground-color) self-start text-xl font-semibold tracking-tight leading-none">
											{portfolio.name}
										</p>

										<p className="text-(--foreground-color) self-end truncate text-sm font-medium leading-none">
											{portfolio.role}
										</p>
									</div>
								</div>
							</div>

							<LanguageSwitcher
								currentLocale={currentLocale}
								label={labels.languageSwitcher}
								{...(page ? { page } : {})}
							/>
						</div>

						<div className="relative">
							<div
								className={[
									// COLLAPSIBLE CONTAINER
									"overflow-hidden [contain:layout_paint] will-change-[height,opacity]",
									// DESKTOP LAYOUT
									"sm:flex sm:flex-col sm:justify-end",
									// DESKTOP COLLAPSED HEIGHT AND OPACITY
									"sm:h-[calc(var(--header-details-height)*(1-var(--header-progress)))] sm:opacity-[calc(1-var(--header-progress))]",
									// MOBILE MEASURED HEIGHT
									"max-sm:data-ready:not-data-collapsed:max-h-(--header-details-height) max-sm:data-ready:will-change-[opacity,transform]",
									// MOBILE COLLAPSED STATE
									"max-sm:data-collapsed:max-h-0 max-sm:data-collapsed:[translate:0_-0.5rem] max-sm:data-collapsed:opacity-0",
									// MOBILE TRANSITION
									"max-sm:motion-safe:data-ready:[transition:max-height_380ms_ease,opacity_320ms_linear,transform_380ms_ease]",
									// PRINT
									"print:h-auto! print:max-h-none! print:opacity-100! print:overflow-visible!",
								].join(" ")}
								data-header-scroll-hidden
							>
								<div className="max-sm:pt-4 max-sm:text-sm sm:flex-none" data-header-scroll-content>
									<p>{portfolio.location}</p>

									{portfolio.links.length > 0 ? (
										<div className="mt-4">
											{contactLinks.length > 0 ? (
												<p>
													{contactLinks.map((link, index) => (
														<span key={link.href}>
															{index > 0 ? " - " : ""}

															<a
																aria-label={getContactLinkLabel(link, labels)}
																href={link.href}
																className="underline underline-offset-2 hover:text-(--muted-color)"
															>
																{link.label}
															</a>
														</span>
													))}
												</p>
											) : null}

											{profileLinks.length > 0 ? (
												<p>
													{profileLinks.map((link, index) => (
														<span key={link.href}>
															{index > 0 ? " - " : ""}

															<a
																className="underline underline-offset-2 hover:text-(--muted-color)"
																href={link.href}
																rel="noreferrer"
																target="_blank"
															>
																{link.label}
															</a>
														</span>
													))}
												</p>
											) : null}
										</div>
									) : null}

									<a
										className="mt-1 inline-flex underline underline-offset-2 hover:text-(--muted-color)"
										href={getMediaUrl("/CV_Developer_Max_Remy.pdf")}
									>
										{labels.downloadCv}
									</a>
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
									"[html[data-overlay-blur]_&]:block",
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
