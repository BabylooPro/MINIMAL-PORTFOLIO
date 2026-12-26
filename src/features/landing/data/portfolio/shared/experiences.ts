import type { Experience } from "@/src/types/portfolio";

type ExperienceMetadata = Omit<
	Pick<Experience, "id" | "company" | "startDate" | "endDate" | "datePrecision">,
	"company"
> & {
	company?: string;
};

type LocalizedExperience = Pick<Experience, "role" | "employmentType" | "location" | "description">;

const sharedExperiences = [
	{
		id: "mihos-lead-engineer",
		company: "MIHOS",
		startDate: "2026-09",
		endDate: null,
		datePrecision: "month",
	},
	{
		id: "muum-software-engineer",
		company: "MUUM",
		startDate: "2025-05",
		endDate: null,
		datePrecision: "month",
	},
	{
		id: "confidential-client-software-engineer",
		startDate: "2024-08",
		endDate: "2025-03",
		datePrecision: "month",
	},
	{
		id: "new-tells-studio-frontend-developer",
		company: "New Tells Studio",
		startDate: "2024-08",
		endDate: "2024-12",
		datePrecision: "month",
	},
	{
		id: "max-remy-dev-founder",
		company: "Max Remy Dev",
		startDate: "2023-03",
		endDate: null,
		datePrecision: "month",
	},
	{
		id: "various-clients-freelance-developer",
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

export const firstPersonalExperienceId = "self-taught-junior-developer";

type ExperienceId = (typeof sharedExperiences)[number]["id"];
type LocalizedCompanyExperienceId = "confidential-client-software-engineer" | "various-clients-freelance-developer" | "self-taught-junior-developer" | "self-taught-computing-beginnings";

export type LocalizedExperienceContent = {
	[Id in ExperienceId]: LocalizedExperience & (Id extends LocalizedCompanyExperienceId ? Pick<Experience, "company"> : { company?: never });
};

export function createLocalizedExperiences(content: LocalizedExperienceContent): Experience[] {
	return sharedExperiences.map((experience) => {
		const localizedExperience = content[experience.id];
		const sharedCompany = "company" in experience ? experience.company : undefined;
		const company = localizedExperience.company ?? sharedCompany;
		if (!company) throw new Error(`Missing company for ${experience.id}.`);
		return { ...experience, ...localizedExperience, company };
	});
}
