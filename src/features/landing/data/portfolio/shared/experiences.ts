import type { Experience } from "@/src/types/portfolio";

type WorkLabels = Record<"freelance" | "switzerland" | "hybrid" | "remote", string>;
type ExperienceMetadata = Pick<Experience, "id" | "startDate" | "endDate" | "datePrecision" | "technologies"> & {
	title?: string;
	context?: readonly (keyof WorkLabels)[];
};

const sharedExperiences = [
	{
		id: "mihos-lead-engineer",
		title: "MIHOS",
		context: ["freelance", "hybrid"],
		technologies: ["Next.js (web)", "Expo (mobile)", "Tauri (desktop)"],
		startDate: "2026-09",
		endDate: null,
		datePrecision: "month",
	},
	{
		id: "muum-software-engineer",
		title: "MUUM",
		context: ["freelance", "hybrid"],
		technologies: ["Swift", "SwiftUI", "Apple Watch", "Garmin", "HealthKit"],
		startDate: "2025-05",
		endDate: null,
		datePrecision: "month",
	},
	{
		id: "confidential-client-software-engineer",
		context: ["freelance", "remote"],
		technologies: ["C#", "ASP.NET Core", ".NET MAUI", "Docker", "Grafana", "Prometheus"],
		startDate: "2024-08",
		endDate: "2025-03",
		datePrecision: "month",
	},
	{
		id: "new-tells-studio-frontend-developer",
		title: "New Tells Studio",
		context: ["freelance", "remote"],
		technologies: ["Next.js", "Figma", "Rive"],
		startDate: "2024-08",
		endDate: "2024-12",
		datePrecision: "month",
	},
	{
		id: "max-remy-dev-founder",
		title: "Max Remy Dev",
		context: ["switzerland", "remote"],
		startDate: "2023-03",
		endDate: null,
		datePrecision: "month",
	},
	{
		id: "various-clients-freelance-developer",
		context: ["switzerland", "hybrid"],
		startDate: "2017",
		endDate: "2023",
		datePrecision: "year",
	},
	{
		id: "self-taught-junior-developer",
		startDate: "2014",
		endDate: "2017",
		datePrecision: "year",
	},
	{
		id: "self-taught-computing-beginnings",
		startDate: "2010",
		endDate: "2014",
		datePrecision: "year",
	},
] as const satisfies readonly ExperienceMetadata[];

export type LocalizedExperienceContent = { work: WorkLabels } & {
	[Entry in (typeof sharedExperiences)[number] as Entry["id"]]: {
		description: string;
	} & (Entry extends { title: string } ? { title?: never } : { title: string })
		& (Entry extends { context: readonly string[] } ? { role: string } : { role?: never });
};

export function createLocalizedExperiences(content: LocalizedExperienceContent): Experience[] {
	return sharedExperiences.map((entry) => {
		const localized = content[entry.id];
		const { context, ...experience }: ExperienceMetadata = entry;
		const title = experience.title ?? localized.title;
		if (!title) throw new Error(`Missing title for ${experience.id}.`);

		return { ...experience, ...localized, title, ...(context ? { context: context.map((key) => content.work[key]) } : {}) };
	});
}
