import { Section, SectionHeading } from "@/src/components/ui/Section";
import { SkillList, skillGridClass } from "@/src/features/landing/SkillList";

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

			<dl className={`${skillGridClass} sm:grid-cols-[max-content_1fr]`}>
				{skillGroups.map(({ id, label, skills }) => (
					<div key={id} className="sm:col-span-full sm:grid sm:grid-cols-subgrid">
						<dt className="font-semibold text-(--foreground-color)">{label}</dt>
						<dd className="mt-1 flex min-w-0 gap-1.5 sm:mt-0">
							<span aria-hidden="true" className="my-1 w-px shrink-0 bg-(--border-color)" />
							<SkillList items={skills} expandAcronyms className="min-w-0 origin-left sm:[@media(scripting:enabled)]:whitespace-nowrap" />
						</dd>
					</div>
				))}
			</dl>
		</Section>
	);
}
