import type { ComponentType } from "react";

import { BookOpenIcon } from "@/src/components/icons/BookOpenIcon";
import { EarIcon } from "@/src/components/icons/EarIcon";
import { MessageIcon } from "@/src/components/icons/MessageIcon";
import { PencilIcon } from "@/src/components/icons/PencilIcon";
import { Section, SectionHeading } from "@/src/components/ui/Section";

import type { Language } from "@/src/types/portfolio";

type LanguagesSectionProps = {
	title: string;
	languages: readonly Language[];
};

type LanguageCapability = keyof Language["capabilities"];

const capabilityDefinitions = [
	{ id: "listening", Icon: EarIcon },
	{ id: "reading", Icon: BookOpenIcon },
	{ id: "speaking", Icon: MessageIcon },
	{ id: "writing", Icon: PencilIcon },
] as const satisfies readonly { id: LanguageCapability; Icon: ComponentType }[];

export function LanguagesSection({ languages, title }: Readonly<LanguagesSectionProps>) {
	if (languages.length === 0) return null;

	return (
		<Section labelledBy="languages-title">
			<SectionHeading id="languages-title">{title}</SectionHeading>

			<ul className="mt-2 grid grid-cols-[auto_auto_auto_1fr] gap-1.5 sm:text-[min(2vw,0.85rem)] sm:leading-6 sm:tracking-tight">
				{languages.map((language) => (
					<li className="col-span-full grid grid-cols-subgrid sm:items-center" key={language.label}>
						<span className="font-semibold text-(--foreground-color)">{language.label}</span>
						<span aria-hidden="true">-</span>
						<span>{language.level}</span>

						<ul className="mt-1 flex flex-wrap items-center gap-x-1 max-sm:col-span-full sm:mt-0 sm:before:mr-0.5 sm:before:h-4 sm:before:w-px sm:before:bg-(--border-color) [&_svg]:text-(--foreground-color)">
							{capabilityDefinitions
								.filter(({ id }) => language.capabilities[id])
								.map(({ Icon, id }, index, capabilities) => (
									<li className="flex items-center gap-0.5" key={id}>
										<Icon />
										{language.capabilities[id]}{index < capabilities.length - 1 ? "," : ""}
									</li>
								))}
						</ul>
					</li>
				))}
			</ul>
		</Section>
	);
}
