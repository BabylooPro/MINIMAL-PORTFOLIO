import { ArrowUpIcon } from "@/src/components/icons/ArrowUpIcon";
import { Container } from "@/src/components/ui/Container";
import { Tooltip } from "@/src/components/ui/Tooltip";
import { ThemeSwitcher } from "@/src/features/themes/ThemeSwitcher";
import { getLegalPagePath, type LegalPageId, type Locale, legalPageIds } from "@/src/lib/i18n/config";

import type { Messages } from "@/src/lib/i18n/messages/types";

const expansion = "sm:motion-safe:transition-[margin,padding,font-size] sm:ease-[ease]";

type FooterProps = {
	company: string;
	currentLocale: Locale;
	currentPage?: LegalPageId;
	footer: Messages["footer"];
	theme: Messages["theme"];
};

export function Footer({ company, currentLocale, currentPage, footer, theme }: Readonly<FooterProps>) {
	const year = new Date().getFullYear();

	const version: string = import.meta.env.VITE_APP_VERSION;
	const build: string = import.meta.env.VITE_APP_BUILD;

	const legalLinks = legalPageIds.map((page) => ({ page, label: footer[page] }));

	return (
		<footer
			className={[
				// POSITION
				"sticky bottom-0 z-40 print:static",
				// Reserve the extra padding so expansion never changes the scroll limit.
				"sm:mt-6 sm:in-data-end:mt-0",
				expansion,
				// BACKGROUND AND SAFE AREA
				"bg-(--background-color) pb-[env(safe-area-inset-bottom)]",
				// TYPOGRAPHY
				"text-sm text-(--muted-color)",
			].join(" ")}
			data-page-footer
		>
			<Container>
				<div
					className={[
						// GRID
						"grid grid-cols-[auto_1fr_auto] items-center max-[23rem]:grid-cols-[1fr_auto] max-[23rem]:grid-rows-[2.5rem_2.75rem]",
						// BORDER AND SPACING
						"border-t border-(--border-color) py-3 max-[23rem]:py-0",
						// DESKTOP EXPANSION
						"sm:grid-rows-[2.25rem] sm:py-1.5 sm:in-data-end:py-4.5",
						expansion,
					].join(" ")}
				>
					<div
						className={[
							// FOOTER ACTIONS
							"flex flex-col items-start gap-x-4 gap-y-1 sm:flex-row sm:items-center max-[23rem]:contents",
							// CLIP LEADING DIVIDERS WHILE KEEPING FOCUS OUTLINES VISIBLE
							"-mx-1.5 overflow-x-clip px-1.5",
						].join(" ")}
					>
						<Tooltip
							id="footer-version"
							trigger={<>© {year} {company}</>}
							triggerClassName={[
								// TRANSITION
								"hover:text-(--foreground-color)",
								expansion,
								// EXPANDED SIZE
								"sm:in-data-end:text-base",
							].join(" ")}
							triggerLabel={footer.version}
						>
							<p>v{version} ({build})</p>
						</Tooltip>

						<nav aria-label={footer.navigationLabel}>
							<ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
								{legalLinks.map(({ label, page }) => (
									<li className="relative flex items-center max-sm:first:*:first:hidden" key={page}>
										<span aria-hidden="true" className="absolute -left-2 h-3 w-0.5 -translate-x-1/2 bg-(--border-color)" />
										<a
											aria-current={currentPage === page ? "page" : undefined}
											className={[
												// HOVER
												"not-aria-[current=page]:hover:text-(--foreground-color)",
												// CURRENT PAGE
												"aria-[current=page]:text-(--body-color)",
											].join(" ")}
											href={getLegalPagePath(currentLocale, page)}
										>
											{label}
										</a>
									</li>
								))}
							</ul>
						</nav>
					</div>

					<a
						aria-label={footer.backToTop}
						className={[
							// POSITION
							"justify-self-center",
							// BUTTON LAYOUT
							"flex size-11 items-center justify-center sm:size-9",
							// SURFACE
							"text-(--foreground-color)",
							// EFFECTS
							"hover:bg-(--foreground-color) hover:text-(--background-color)",
							// FOCUS
							"focus-visible:bg-(--foreground-color) focus-visible:text-(--background-color)",
						].join(" ")}
						href="#top"
						id="back"
						data-back-to-top
						title={footer.backToTop}
					>
						<ArrowUpIcon />
					</a>

					<div className="col-start-3 row-start-1 max-[23rem]:col-start-2">
						<ThemeSwitcher theme={theme} />
					</div>
				</div>
			</Container>
		</footer>
	);
}
