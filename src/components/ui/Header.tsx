import "./header.css";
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
		<div className="pointer-events-none sticky top-0 z-40" data-header-space>
			<header className="pointer-events-auto relative z-40 bg-(--background-color) pt-[env(safe-area-inset-top)]" data-page-top data-page-header-shell tabIndex={-1}>
				<Container>
					<div data-page-header>
						<div className="relative flex items-start justify-between gap-4">
							<div className="min-w-0 flex-1" data-header-identity-transition>
								<div data-header-identity>
									<IdentityHeading className="flex items-center gap-3 text-3xl font-semibold tracking-tight text-(--foreground-color) max-sm:contents">
										<a href={getLocalePath(currentLocale)} className="size-10 max-sm:row-span-2" data-header-morph="avatar">
											<span className="sr-only">{portfolio.name}</span>

											<img
												src="/myface.jpg"
												alt=""
												aria-hidden="true"
												className="size-full object-cover"
											/>
										</a>

										<span className="max-sm:place-self-start max-sm:text-xl max-sm:leading-6" data-header-morph="name">
											{portfolio.name}
										</span>
									</IdentityHeading>

									<p className="self-end text-balance text-sm font-medium sm:hidden" data-mobile-role-rotator>
										<span className="sr-only">
											{portfolio.role}
										</span>

										{mobileRoles.map((role, index) => (
											<span aria-hidden="true" data-mobile-role hidden={index > 0} key={role}>
												{role}
											</span>
										))}
									</p>

									<p className="mt-2 hidden font-medium text-(--foreground-color) sm:block sm:pb-1" data-header-morph="role">
										{portfolio.role}
									</p>
								</div>

								<div aria-hidden="true" className="hidden" data-header-compact-identity>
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
							<div className="overflow-hidden sm:flex sm:flex-col sm:justify-end" data-header-scroll-hidden>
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
