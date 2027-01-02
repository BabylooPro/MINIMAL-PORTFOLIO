import { Fragment } from "react";

import skillLogos from "@/src/features/landing/skill-logos.svg";
import type { Skill } from "@/src/types/portfolio";

export const skillGridClass = "mt-2 grid gap-1.5 sm:tracking-tight";

const wideLogos = new Set(["dotnet", "tailwindcss", "docker", "aws", "android"]);

// INLINE SPANS CANNOT PROVIDE THE LAYOUT CONTAINMENT REQUIRED BY "until-found"
const termClass = [
	// BASE
	"skill-term group/term inline-block overflow-hidden align-top",
	// NATIVE FIND
	"supports-[content-visibility:hidden]:*:[[hidden]]:block supports-[content-visibility:hidden]:*:[[hidden]]:[content-visibility:hidden]",
	// MOBILE EXPANSION
	"max-sm:not-has-[:last-child[hidden]]:inline-flex max-sm:not-has-[:last-child[hidden]]:flex-col max-sm:not-has-[:last-child[hidden]]:align-bottom",
	// DESKTOP LABEL
	"sm:[@media(scripting:enabled)]:whitespace-nowrap",
	// MATCH HIGHLIGHT
	"sm:[@media(scripting:enabled)]:not-has-[:last-child[hidden]]:[text-decoration:underline_var(--border-color)]",
	"sm:[@media(scripting:enabled)]:not-has-[:last-child[hidden]]:underline-offset-[0.2em]",
].join(" ");

const definitionClass = [
	// BASE AND MOBILE ORDER
	"supports-[content-visibility:hidden]:block max-sm:order-1",
	// DESKTOP PLACEMENT
	"sm:[@media(scripting:enabled)]:group-not-has-[:last-child[hidden]]/term:absolute",
	"sm:[@media(scripting:enabled)]:group-not-has-[:last-child[hidden]]/term:right-0",
	"sm:[@media(scripting:enabled)]:group-not-has-[:last-child[hidden]]/term:bottom-[calc(100%+0.5rem+1px)]",
	"sm:[@media(scripting:enabled)]:group-not-has-[:last-child[hidden]]/term:bg-(--background-color)",
	"sm:[@media(scripting:enabled)]:group-not-has-[:last-child[hidden]]/term:z-10",
	// FREE SPACE IN THE COMPACT HEADER OR BESIDE THE LIST
	"[[style*=opacity]]:pointer-events-none [[style*=top]]:bottom-auto! [[style*=top]]:w-max [[style*=top]]:z-50!",
	"max-[90rem]:[[style*=top]]:fixed! max-[90rem]:[[style*=top]]:inset-[env(safe-area-inset-top)_calc(50%-12rem)_auto_auto]!",
	"max-[90rem]:[[style*=top]]:max-w-80! max-[90rem]:[[style*=top]]:h-9 max-[90rem]:[[style*=top]]:content-end max-[90rem]:[[style*=top]]:leading-[1.125]",
	"min-[90rem]:[[style*=top]]:left-[calc(100%+1rem)]",
	// WIDTH AND TEXT WRAPPING
	"sm:[@media(scripting:enabled)]:group-not-has-[:last-child[hidden]]/term:max-w-[calc(100%-10rem)]",
	"sm:[@media(scripting:enabled)]:group-not-has-[:last-child[hidden]]/term:text-right",
	"sm:[@media(scripting:enabled)]:group-not-has-[:last-child[hidden]]/term:text-(--body-color)",
	"sm:[@media(scripting:enabled)]:group-not-has-[:last-child[hidden]]/term:whitespace-normal",
	"sm:[@media(scripting:enabled)]:group-not-has-[:last-child[hidden]]/term:wrap-anywhere",
].join(" ");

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

// DEVELOPMENT SKIPS THE PRERENDER STEP THAT RESTORES "until-found"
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
		<ul className={`text-balance *:inline-flex *:items-center *:gap-0.5 *:align-top [&_svg]:shrink-0 ${className ?? ""}`}>
			{items.map(({ id, label, icon, searchDefinition }, index) => {
				const definition = expandAcronyms && (searchDefinition ?? expansions.get(label));
				const Term = searchDefinition ? "span" : "abbr";
				const definitionId = id.replaceAll(" ", "-");
				const comma = index < items.length - 1 ? "," : "";

				return (
					<Fragment key={id}>
						{index > 0 ? " " : null}

						<li className={definition && icon ? "group" : undefined}>
							{icon && (
								<svg
									aria-hidden="true"
									className={definition ? "max-sm:group-not-has-[:last-child[hidden]]:self-start max-sm:group-not-has-[:last-child[hidden]]:mt-1.5" : undefined}
									fill="currentColor" height="12" width={wideLogos.has(icon) ? 16 : 12}
								>
									<use href={`${skillLogos}#${icon}`} />
								</svg>
							)}

							{definition ? (
								<span>
									<Term className={termClass} aria-describedby={definitionId}>
										<span>{label}</span>

										{label === "STT" || label === "TTS" ? (
											<span className={definitionClass} id={`${id}-alias`} data-alias data-until-found="" ref={hideDefinition}>{definition.replaceAll("-", " ")}</span>
										) : null}

										<span className={definitionClass} id={definitionId} lang={id === "HERMES" ? undefined : "en"} data-until-found="" ref={hideDefinition}>{definition}</span>
									</Term>{comma}
								</span>
							) : label + comma}
						</li>
					</Fragment>
				);
			})}
		</ul>
	);
}
