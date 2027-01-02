import type { Portfolio } from "@/src/types/portfolio";

export const experienceYears = 10;
export const specialization = "FullStack";
export const freelance = "Freelance";
export const publicLocation = { city: "Moudon", canton: "Vaud", countryCode: "CH" };

export const sharedPortfolioDetails = {
	name: "Max Remy",
	company: "Max Remy Dev",
	links: [
		{ label: "maxremy.dev@gmail.com", href: "mailto:maxremy.dev@gmail.com" },
		{ label: "+41 79 873 06 05", href: "tel:+41798730605" },
		{ label: "LinkedIn", href: "https://www.linkedin.com/in/maxremydev" },
		{ label: "GitHub", href: "https://github.com/babyloopro" },
		{ label: "YouTube", href: "https://www.youtube.com/@MaxRemyDev" },
		{ label: "Twitter", href: "https://x.com/babyloopro" },
	],
} satisfies Pick<Portfolio, "name" | "company" | "links">;

export function createProfileTitles(developer: string, countryPhrase: string) {
	const socialTitle = `${sharedPortfolioDetails.name} - ${developer}`;
	return { socialTitle, title: `${socialTitle} ${countryPhrase}` };
}
