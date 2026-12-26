import { Section, SectionHeading } from "@/src/components/ui/Section";
import type { SkillGroup } from "@/src/types/portfolio";

type SkillsSectionProps = {
	title: string;
	skillGroups: readonly SkillGroup[];
};

const skillLogos: Record<string, string> = {
	"C#": "csharp",
	Python: "python",
	Swift: "swift",
	JavaScript: "javascript",
	TypeScript: "typescript",
	".NET / ASP.NET Core": "dotnet",
	Django: "django",
	"Node.js": "nodejs",
	"Express.js": "express",
	"React.js": "react",
	"Next.js": "nextjs",
	HTML: "html5",
	CSS: "css3",
	"Tailwind CSS": "tailwindcss",
	SwiftUI: "swift",
	Flutter: "flutter",
	MySQL: "mysql",
	MongoDB: "mongodb",
	SQLite: "sqlite",
	PostgreSQL: "postgresql",
	Docker: "docker",
	"GitHub Actions": "github",
	AWS: "aws",
	GCP: "google",
	Azure: "azure",
	Kubernetes: "kubernetes",
	Windows: "windows",
	MacOS: "macos",
	Linux: "linux",
};

function renderTechnology(skill: string, index: number, skills: readonly string[]) {
	const logo = skillLogos[skill];

	return (
		<li className="flex items-center gap-0.5" key={skill}>
			{logo ? (
				<svg aria-hidden="true" className="size-3 shrink-0" fill="currentColor">
					<use href={`/skill-logos.svg#${logo}`} />
				</svg>
			) : null}
			{skill}{index < skills.length - 1 ? "," : ""}
		</li>
	);
}

export function SkillsSection({ skillGroups, title }: Readonly<SkillsSectionProps>) {
	if (skillGroups.length === 0) return null;

	return (
		<Section labelledBy="skills-title">
			<SectionHeading id="skills-title">{title}</SectionHeading>

			<dl className="mt-2 grid gap-1.5 sm:grid-cols-[auto_1fr] sm:text-[min(2vw,0.85rem)] sm:leading-6 sm:tracking-tight">
				{skillGroups.map(({ id, label, skills }) => (
					<div key={id} className="sm:col-span-full sm:grid sm:grid-cols-subgrid">
						<dt className="font-semibold text-(--foreground-color)">{label}</dt>
						<dd className="mt-1 flex gap-1.5 sm:mt-0 sm:min-w-max">
							<span aria-hidden="true" className="my-1 w-px shrink-0 bg-(--border-color)" />
							<ul className="flex flex-wrap gap-x-1">{skills.map(renderTechnology)}</ul>
						</dd>
					</div>
				))}
			</dl>
		</Section>
	);
}
