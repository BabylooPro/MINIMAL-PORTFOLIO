export type ExternalLink = {
	label: string;
	href: string;
};

export type Experience = {
	id: string;
	title: string;
	role?: string;
	context?: readonly string[];
	technologies?: readonly string[];
	startDate: string;
	endDate: string | null;
	datePrecision: DatePrecision;
	description: string;
};

export type DatePrecision = "month" | "year";

export type Skill = {
	id: string;
	label: string;
	icon: string | undefined;
	searchDefinition?: string | undefined;
};

export type SkillGroup = {
	id: string;
	label: string;
	skills: readonly Skill[];
};

export type Language = {
	id: string;
	label: string;
	level: string;
	capabilities: readonly Skill[];
};

export type Portfolio = {
	name: string;
	company: string;
	role: string;
	roleAliases: string;
	location: string;
	summary: string;
	links: readonly ExternalLink[];
	skillGroups: readonly SkillGroup[];
	languages: readonly Language[];
	experiences: readonly Experience[];
};
