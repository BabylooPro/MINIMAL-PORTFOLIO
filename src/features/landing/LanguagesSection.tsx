import type { ComponentType } from "react";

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
	{ id: "speaking", Icon: MessageIcon },
	{ id: "writing", Icon: PencilIcon },
] as const satisfies readonly { id: LanguageCapability; Icon: ComponentType }[];

export function LanguagesSection({ languages, title }: Readonly<LanguagesSectionProps>) {
	if (languages.length === 0) return null;

	return (
		<Section labelledBy="languages-title">
			<SectionHeading id="languages-title">{title}</SectionHeading>

			<ul className="mt-2 grid gap-4 sm:grid-cols-[max-content_1fr] sm:gap-y-1">
				{languages.map((language) => (
					<li className="sm:col-span-full sm:grid sm:grid-cols-subgrid sm:items-center" key={language.label}>
						<p>
							<span className="font-semibold text-(--foreground-color)">{language.label}</span> - {language.level}
						</p>

						<ul className="mt-1 flex items-center gap-3 max-[23rem]:grid max-[23rem]:grid-cols-3 sm:mt-0 sm:gap-4 sm:before:h-4 sm:before:w-px sm:before:bg-(--border-color) [&_svg]:text-(--foreground-color)">
							{capabilityDefinitions.map(({ Icon, id }) => {
								const capability = language.capabilities[id];
								if (!capability) return null;

								return (
									<li className="flex items-center gap-1 py-0.5 max-[23rem]:flex-col sm:gap-1.5" key={id}>
										<Icon />
										{capability}
									</li>
								);
							})}
						</ul>
					</li>
				))}
			</ul>
		</Section>
	);
}
