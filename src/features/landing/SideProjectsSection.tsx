import { ExternalLink } from "@/src/components/ui/ExternalLink";
import { Section } from "@/src/components/ui/Section";
import sideProjects from "@/src/features/landing/generated/side-projects.json";
import skillLogos from "@/src/features/landing/skill-logos.svg";

import type { Locale } from "@/src/lib/i18n/config";

import { formatSideProjectDate } from "@/src/lib/i18n/format";

import type { Messages } from "@/src/lib/i18n/messages/types";
import type { GeneratedSideProject } from "@/src/types/side-projects";

type SideProjectsSectionProps = { locale: Locale; content: Messages["sideProjects"]; title: Messages["sections"]["sideProjects"] };

const generatedProjects: readonly GeneratedSideProject[] = sideProjects.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));

const technologies: Record<string, string[]> = {
	"maxremydev/dont-commit-just-save": ["VS Code", "Git"],
	"babyloopro/open-autotools": ["CLI"],
	"babyloopro/contactform.csharp": [".NET 8", "AWS Lambda"],
	"babyloopro/showgooglereviews.jsx": ["React", "Google Maps API"],
};

const languageIcons: Record<string, string> = {
	TypeScript: "typescript",
	Python: "python",
	"C#": "csharp",
	JavaScript: "javascript",
};

function homepageLabel(url: string): string {
	const { hostname } = new URL(url);
	if (hostname === "marketplace.visualstudio.com") return "VS Marketplace";
	if (hostname === "pypi.org") return "PyPI";
	return hostname;
}

const dividerClass = "bg-(--divider) opacity-30";

const linkClass = [
	// TOUCH TARGET
	"relative inline-flex pointer-coarse:min-h-11",
	"after:absolute after:inset-x-0 max-sm:after:h-8 any-pointer-coarse:after:h-8",
	// HOVER AND FOCUS
	"hover:underline focus-visible:underline",
].join(" ");

export function SideProjectsSection({ content, locale, title }: Readonly<SideProjectsSectionProps>) {
	if (generatedProjects.length === 0) return null;

	return (
		<Section labelledBy="side-projects-title" title={title} highlight="items">
			<ul className="grid gap-x-6 [--divider:var(--border-color)] sm:grid-cols-2">
				{generatedProjects.map((project, index) => {
					const localizedProject = content.projects[project.slug];
					const name = localizedProject?.title ?? project.name;
					const description = localizedProject?.description ?? project.githubDescription;
					const language = project.primaryLanguage;
					const icon = language && languageIcons[language];
					const topics = technologies[project.slug] ?? project.topics;

					return (
						<li key={project.slug} className="sm:flex sm:flex-col">
							{index > 0 ? (
								<span
									aria-hidden="true"
									className={[
										// ROW DIVIDER
										dividerClass,
										"block h-0.5",
										// DESKTOP VISIBILITY
										index === 1 ? "sm:hidden" : "",
									].join(" ")}
								/>
							) : null}
							<article
								id={project.slug.split("/").pop()}
								className={[
									// PROJECT LAYOUT
									"readable my-0.75 flex-1 py-2 sm:flex sm:flex-col",
									// SPLIT THE HIT AREA AT THE COLUMN DIVIDER
									index % 2 === 1 ? "sm:before:-left-1" : "sm:before:-right-1",
								].join(" ")}
							>
								{index % 2 === 1 ? (
									<span
										aria-hidden="true"
										className={[
											// COLUMN DIVIDER POSITION
											"pointer-events-none absolute inset-y-2 -left-1 -translate-x-1/2",
											// DESKTOP VISIBILITY AND COLOR
											dividerClass,
											"hidden w-0.5 sm:block",
										].join(" ")}
									/>
								) : null}
								<div className="flex flex-wrap items-baseline justify-between gap-x-3">
									<h3 className="font-semibold text-(--foreground-color)">{name}</h3>
									<time dateTime={project.createdAt} className="text-sm text-(--muted-color) [font-variant-numeric:tabular-nums]">
										{formatSideProjectDate(locale, project.createdAt)}
									</time>
								</div>

								<p className="mt-1 flex-1 text-balance leading-6">{description}</p>

								<p className="mt-2 text-sm text-(--muted-color)">
									{language ? (
										<span className="inline-flex items-center gap-1 align-top font-medium text-(--body-color)">
											{icon ? (
												<svg aria-hidden="true" width="13" height="13" fill="currentColor">
													<use href={`${skillLogos}#${icon}`} />
												</svg>
											) : null}
											{language}{topics.length > 0 ? "," : ""}
										</span>
									) : null}

									{language && topics.length > 0 ? " " : null}{topics.join(", ")}
								</p>

								<p
									className={[
										// LINK LAYOUT
										"mt-2 flex flex-wrap items-center gap-x-3",
										// TYPOGRAPHY
										"text-sm font-medium text-(--foreground-color)",
									].join(" ")}
								>
									<ExternalLink className={linkClass} href={project.repositoryUrl}>
										GitHub<span className="sr-only"> - {name}</span>
									</ExternalLink>

									{project.homepageUrl ? (<>
										<span aria-hidden="true" className="h-4 w-0.5 bg-(--border-color)" />
										<ExternalLink className={linkClass} href={project.homepageUrl}>
											{homepageLabel(project.homepageUrl)}<span className="sr-only"> - {name}</span>
										</ExternalLink>
									</>) : null}
								</p>
							</article>
						</li>
					);
				})}
			</ul>
		</Section>
	);
}
