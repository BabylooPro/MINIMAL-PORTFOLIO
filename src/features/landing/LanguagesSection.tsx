import { Section } from "@/src/components/ui/Section";
import { SkillList, skillGridClass } from "@/src/features/landing/SkillList";

import type { Language } from "@/src/types/portfolio";

type LanguagesSectionProps = {
	title: string;
	languages: readonly Language[];
};

export function LanguagesSection({ languages, title }: Readonly<LanguagesSectionProps>) {
	if (languages.length === 0) return null;

	return (
		<Section labelledBy="languages-title" title={title} highlight="items">
			<ul
				className={[
					// SHARED SPACING
					skillGridClass,
					// LANGUAGE, LEVEL AND SKILL COLUMNS
					"grid-cols-[auto_auto_auto_auto_1fr]",
				].join(" ")}
			>
				{languages.map((language) => (
					<li className="readable -my-0.75 col-span-full grid grid-cols-subgrid py-0.75 sm:items-center" key={language.id} id={language.id}>
						<span className="font-semibold text-(--foreground-color)">{language.label}</span>
						<span aria-hidden="true" className="font-semibold">-</span>
						<span>{language.level}</span>
						<span aria-hidden="true" className="hidden h-4 w-0.5 bg-(--border-color) sm:block" />
						<SkillList
							className={[
								// SPACING AFTER COMMAS
								"[word-spacing:0.375rem] max-[23rem]:[word-spacing:0.1875rem]",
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
