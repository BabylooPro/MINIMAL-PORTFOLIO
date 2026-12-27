import { ArrowUpIcon } from "@/src/components/icons/ArrowUpIcon";
import { Container } from "@/src/components/ui/Container";
import { Tooltip } from "@/src/components/ui/Tooltip";
import { ThemeSwitcher } from "@/src/features/themes/ThemeSwitcher";
import { getLegalPagePath, type LegalPageId, type Locale, legalPageIds } from "@/src/lib/i18n/config";

import type { Messages } from "@/src/lib/i18n/messages/types";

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
				"group/footer fixed print:static inset-x-0 bottom-0 z-40",
				// BACKGROUND AND SAFE AREA
				"bg-(--background-color) pb-[env(safe-area-inset-bottom)]",
				// TYPOGRAPHY
				"text-sm text-(--muted-color)",
			].join(" ")}
			data-page-footer
		>
			<a
				aria-label={footer.backToTop}
				className={[
					// POSITION
					"absolute bottom-full left-1/2 z-50 mb-2",
					// BUTTON LAYOUT
					"flex size-9 -translate-x-1/2 items-center justify-center",
					// SURFACE
					"border border-(--border-color) bg-(--background-color) text-(--foreground-color) shadow-sm",
					// EFFECTS
					"transition-[background-color,color,transform] hover:bg-(--foreground-color) hover:text-(--background-color)",
					// FOCUS
					"focus-visible:outline-2 focus-visible:outline-current focus-visible:outline-solid focus-visible:outline-offset-2",
				].join(" ")}
				href="#top"
				data-back-to-top
				title={footer.backToTop}
			>
				<ArrowUpIcon />
			</a>

			<Container>
				<div
					className={[
						// GRID
						"grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2",
						// BORDER AND SPACING
						"border-t border-(--border-color) py-3 sm:py-3",
						// DESKTOP EXPANSION
						"sm:transition-[padding] sm:duration-150 sm:ease-[ease] sm:group-data-expanded/footer:py-6",
					].join(" ")}
				>
					<div
						className={[
							// FOOTER ACTIONS
							"flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1",
							// CLIP LEADING DIVIDERS WHILE KEEPING FOCUS OUTLINES VISIBLE
							"-mx-1.5 overflow-x-clip px-1.5",
						].join(" ")}
					>
						<Tooltip
							id="footer-version"
							trigger={<>© {year} {company}</>}
							triggerClassName={[
								// TRANSITION
								"sm:transition-[font-size] sm:duration-150 sm:ease-[ease]",
								// EXPANDED SIZE
								"sm:group-data-expanded/footer:text-base",
							].join(" ")}
							triggerLabel={footer.version}
						>
							<p>v{version} ({build})</p>
						</Tooltip>

						<nav aria-label={footer.navigationLabel}>
							<ul className="flex flex-wrap items-center gap-x-4 gap-y-1">
								{legalLinks.map(({ label, page }) => (
									<li className="relative flex items-center" key={page}>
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

					<ThemeSwitcher theme={theme} />
				</div>
			</Container>
		</footer>
	);
}
