import { Section, SectionHeading } from "@/src/components/ui/Section";
import { SkillList, skillGridClass } from "@/src/features/landing/SkillList";

import type { Language } from "@/src/types/portfolio";

type LanguagesSectionProps = {
	title: string;
	languages: readonly Language[];
};

export function LanguagesSection({ languages, title }: Readonly<LanguagesSectionProps>) {
	if (languages.length === 0) return null;

	return (
		<Section labelledBy="languages-title">
			<SectionHeading id="languages-title">{title}</SectionHeading>

			<ul
				className={[
					// SHARED SPACING
					skillGridClass,
					// LANGUAGE, LEVEL AND SKILL COLUMNS
					"grid-cols-[auto_auto_auto_auto_1fr]",
				].join(" ")}
			>
				{languages.map((language) => (
					<li className="col-span-full grid grid-cols-subgrid sm:items-center" key={language.label}>
						<span className="font-semibold text-(--foreground-color)">{language.label}</span>
						<span aria-hidden="true">-</span>
						<span>{language.level}</span>
						<span aria-hidden="true" className="hidden h-4 w-px bg-(--border-color) sm:block" />
						<SkillList
							className={[
								// MOBILE ROW
								"mt-1 max-sm:col-span-full",
								// DESKTOP ALIGNMENT
								"sm:mt-0",
							].join(" ")}
							items={language.capabilities}
						/>
					</li>
				))}
			</ul>
		</Section>
	);
}
