export type ExternalLink = {
	label: string;
	href: string;
};

export type Experience = {
	id: string;
	company: string;
	role: string;
	employmentType?: string;
	location?: string;
	startDate: string;
	endDate: string | null;
	datePrecision: DatePrecision;
	description: string;
};

export type DatePrecision = "month" | "year";

export type SkillGroup = {
	id: string;
	label: string;
	skills: readonly string[];
};

export type Language = {
	label: string;
	level: string;
	capabilities: {
		listening?: string;
		reading?: string;
		speaking?: string;
		writing?: string;
	};
};

export type Portfolio = {
	name: string;
	company: string;
	role: string;
	location: string;
	summary: string;
	links: readonly ExternalLink[];
	skillGroups: readonly SkillGroup[];
	languages: readonly Language[];
	experiences: readonly Experience[];
};
