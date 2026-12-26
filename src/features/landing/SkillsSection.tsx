import { Section, SectionHeading } from "@/src/components/ui/Section";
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

			<dl className="mt-2 grid gap-x-3.5 gap-y-1.5 sm:grid-cols-[max-content_1fr]">
				{skillGroups.map(({ id, label, skills }) => (
					<div key={id} className="sm:col-span-full sm:grid sm:grid-cols-subgrid">
						<dt className="font-semibold text-(--foreground-color)">{label}</dt>
						<dd className="mt-0.75 flex gap-2.5 text-pretty sm:mt-0 sm:gap-3.5">
							<span aria-hidden="true" className="my-0.75 w-px shrink-0 bg-(--border-color)" />
							{skills.map((skill) => skill.replaceAll(" ", "\u00a0")).join(", ")}
						</dd>
					</div>
				))}
			</dl>
		</Section>
	);
}
