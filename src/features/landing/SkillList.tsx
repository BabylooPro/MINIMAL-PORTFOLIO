import { Fragment } from "react";

import type { Skill } from "@/src/types/portfolio";

export const skillGridClass = "mt-2 grid gap-1.5 max-[23rem]:text-sm/6 sm:text-[min(1.9vw,0.8125rem)]/6 sm:tracking-tight";

const wideLogos = new Set(["dotnet", "tailwindcss", "docker", "aws", "android"]);

const expansions = new Map([
	["SQL", "Structured Query Language"],
	["HTML", "HyperText Markup Language"],
	["CSS", "Cascading Style Sheets"],
	["MCP", "Model Context Protocol"],
	["STT", "Speech-to-Text"],
	["TTS", "Text-to-Speech"],
	["AWS", "Amazon Web Services"],
	["GCP", "Google Cloud Platform"],
	["FTP", "File Transfer Protocol"],
	["SSH", "Secure Shell"],
	["VPS", "Virtual Private Server"],
	["MVC", "Model-View-Controller"],
	["MVVM", "Model-View-ViewModel"],
	["CI/CD", "Continuous Integration / Continuous Delivery"],
	["TDD", "Test-Driven Development"],
	["BDD", "Behavior-Driven Development"],
]);

// The development client renders directly, bypassing the static HTML conversion.
function hideDefinition(element: HTMLSpanElement | null): void {
	element?.setAttribute("hidden", "until-found");
}

type SkillListProps = {
	items: readonly Skill[];
	className?: string;
	expandAcronyms?: boolean;
};

export function SkillList({ items, className, expandAcronyms }: Readonly<SkillListProps>) {
	return (
		<ul className={className ? `text-balance ${className}` : "text-balance"}>
			{items.map(({ id, label, icon }, index) => {
				const definition = expandAcronyms && expansions.get(label);
				const comma = index < items.length - 1 ? "," : "";
				return (
					<Fragment key={id}>
						{index > 0 ? " " : null}
						<li className="inline-flex items-center gap-0.5 align-top">
							{icon ? (
								<svg aria-hidden="true" className="shrink-0" fill="currentColor" height="12" width={wideLogos.has(icon) ? 16 : 12}>
									<use href={`/skill-logos.svg#${icon}`} />
								</svg>
							) : null}
							{definition ? (
								<span>
									<abbr className="inline-block overflow-hidden align-top" tabIndex={0} aria-describedby={id}>
										<span>{label}</span>
										<span id={id} lang="en" data-until-found="" ref={hideDefinition}>{definition}</span>
									</abbr>{comma}
								</span>
							) : label + comma}
						</li>
					</Fragment>
				);
			})}
		</ul>
	);
}
