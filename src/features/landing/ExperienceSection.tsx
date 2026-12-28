import { Section } from "@/src/components/ui/Section";
import type { Locale } from "@/src/lib/i18n/config";
import { formatPortfolioDate } from "@/src/lib/i18n/format";
import type { Experience } from "@/src/types/portfolio";

type ExperienceSectionProps = {
	locale: Locale;
	title: string;
	sinceLabel: string;
	selfTaughtLabel: string;
	experiences: readonly Experience[];
};

const divider = "flex-1 border-t border-dashed border-(--border-color)";
const secondary = "text-sm text-(--muted-color)";

export function ExperienceSection({ experiences, locale, sinceLabel, selfTaughtLabel, title }: Readonly<ExperienceSectionProps>) {
	if (experiences.length === 0) return null;

	function renderExperience({ id, title, role, startDate, endDate, datePrecision, context, technologies, description }: Experience) {
		const Heading = role ? "h3" : "h4";

		return (
			<li key={id}>
				<article id={id} className="readable -my-2 grid gap-0.5 py-2">
					<header
						className={[
							// TITLE AND DATE ALIGNMENT
							"flex-wrap items-baseline justify-between gap-x-3",
							// DESKTOP LAYOUT
							"sm:flex",
						].join(" ")}
					>
						<Heading className="flex flex-wrap gap-x-4 overflow-hidden">
							<strong className="font-semibold text-(--foreground-color)">{title}</strong>
							{role ? (
								<span className="relative">
									<span aria-hidden="true" className="absolute -left-2 inset-y-1 w-0.5 -translate-x-1/2 bg-(--border-color)" />
									{" "}{role}
								</span>
							) : null}
						</Heading>

						<p className={`${secondary} [font-variant-numeric:tabular-nums]`}>
							{endDate ? (
								<>
									<time dateTime={startDate}>{formatPortfolioDate(locale, startDate, datePrecision)}</time>
									{" \u2013 "}
									<time dateTime={endDate}>{formatPortfolioDate(locale, endDate, datePrecision)}</time>
								</>
							) : (
								<time dateTime={startDate}>{sinceLabel} {formatPortfolioDate(locale, startDate, datePrecision, "long")}</time>
							)}
						</p>
					</header>

					{context ? <p className={secondary}>{context.join(", ")}</p> : null}
					<p className="text-pretty">{description}</p>
					{technologies ? (
						<p className={`${secondary} text-balance`}>
							{technologies.map((name) => name.replaceAll(" ", "\u00a0")).join(", ")}
						</p>
					) : null}
				</article>
			</li>
		);
	}

	const professional = experiences.filter(({ role }) => role);
	const personal = experiences.filter(({ role }) => !role);

	return (
		<Section className="print:break-inside-auto!" labelledBy="experience-title" title={title} highlight="items">
			<ol className="mt-4 grid gap-6">{professional.map(renderExperience)}</ol>
			{personal.length > 0 ? (
				<>
					<h3
						className={[
							// DIVIDER LAYOUT
							"mt-6 flex items-center gap-3",
							// TYPOGRAPHY
							secondary,
						].join(" ")}
					>
						<span className={divider} />
						{selfTaughtLabel}
						<span className={divider} />
					</h3>
					<ol className="mt-4 grid gap-4">{personal.map(renderExperience)}</ol>
				</>
			) : null}
		</Section>
	);
}
