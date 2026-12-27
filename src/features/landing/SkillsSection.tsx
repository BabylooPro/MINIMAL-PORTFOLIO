import { Section, SectionHeading } from "@/src/components/ui/Section";
import { SkillList } from "@/src/features/landing/SkillList";

import type { SkillGroup } from "@/src/types/portfolio";

type SkillsSectionProps = {
	title: string;
	skillGroups: readonly SkillGroup[];
};

export function SkillsSection({ skillGroups, title }: Readonly<SkillsSectionProps>) {
	if (skillGroups.length === 0) return null;

	return (
		<Section labelledBy="skills-title">
			<SectionHeading id="skills-title">{title}</SectionHeading>

			<dl
				className={[
					// GRID AND SCROLL OFFSET
					"relative mt-2 grid scroll-mt-32",
					// ROW AND COLUMN SPACING
					"gap-x-2 gap-y-2.25 print:gap-y-[0.675rem]",
					// DESKTOP COLUMNS
					"sm:grid-cols-[max-content_minmax(0,1fr)]",
				].join(" ")}
			>
				{skillGroups.map(({ id, label, skills }) => (
					<div key={id} className="sm:col-span-full sm:grid sm:grid-cols-subgrid">
						<dt className="font-semibold text-(--foreground-color)">{label}</dt>
						<dd className="mt-1 flex min-w-0 gap-2 sm:mt-0">
							<span aria-hidden="true" className="my-1 w-px shrink-0 bg-(--border-color)" />
							<SkillList items={skills} expandAcronyms className="min-w-0 flex-1" />
						</dd>
					</div>
				))}
			</dl>
		</Section>
	);
}
