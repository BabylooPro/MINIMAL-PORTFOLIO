import { Fragment } from "react";

import type { Skill } from "@/src/types/portfolio";

export const skillGridClass = "mt-2 grid gap-1.5 max-[23rem]:text-sm/6 sm:text-[min(1.9vw,0.8125rem)]/6 sm:tracking-tight";

const wideLogos = new Set(["dotnet", "tailwindcss", "docker", "aws", "android"]);

type SkillListProps = {
	items: readonly Skill[];
	className?: string;
};

export function SkillList({ items, className }: Readonly<SkillListProps>) {
	return (
		<ul className={className ? `text-balance ${className}` : "text-balance"}>
			{items.map(({ id, label, icon }, index) => (
				<Fragment key={id}>
					{index > 0 ? " " : null}
					<li className="inline-flex items-center gap-0.5 align-top">
						{icon ? (
							<svg aria-hidden="true" className="shrink-0" fill="currentColor" height="12" width={wideLogos.has(icon) ? 16 : 12}>
								<use href={`/skill-logos.svg#${icon}`} />
							</svg>
						) : null}
						{label}{index < items.length - 1 ? "," : ""}
					</li>
				</Fragment>
			))}
		</ul>
	);
}
