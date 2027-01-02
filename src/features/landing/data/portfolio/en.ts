import { createLocalizedExperiences, type LocalizedExperienceContent } from "@/src/features/landing/data/portfolio/shared/experiences";
import { createLanguages } from "@/src/features/landing/data/portfolio/shared/languages";
import {
	createProfileTitles, experienceYears, freelance,
	publicLocation, sharedPortfolioDetails, specialization,
} from "@/src/features/landing/data/portfolio/shared/portfolio-details";
import { createSkillGroups, type LocalizedSkillGroupLabels } from "@/src/features/landing/data/portfolio/shared/skill-groups";

import type { Portfolio } from "@/src/types/portfolio";

const profession = "Developer";
const developer = `${specialization} ${profession}`;
const location = { ...publicLocation, country: "Switzerland" };

export const portfolioEn = {
	...sharedPortfolioDetails,
	jobTitle: `${specialization} Software Engineer`,
	sport: "Mountain Athlete",
	roleAliases: developer,
	location,
	summary: `A Swiss Army knife in tech with ${experienceYears}+ years of experience.\n${freelance} and entirely self-taught, with no formal degree.`,
	meta: {
		...createProfileTitles(developer, `in ${location.country}`),
		description: `${freelance} ${specialization} ${profession.toLowerCase()} based in ${location.canton}, ${location.country}. Over ${experienceYears} years of experience in software development.`,
		socialImageAlt: `Portrait of ${sharedPortfolioDetails.name} wearing swim goggles and giving a thumbs-up.`,
	},
	skillGroups: createSkillGroups(skillGroupLabels()),
	languages: createLanguages({
		french: { label: "French", level: "Native" },
		english: { label: "English", level: "Intermediate" },
		german: { label: "German", level: "Beginner" },
		capabilities: { listening: "Listening", reading: "Reading", speaking: "Speaking", writing: "Writing" },
	}),
	experiences: createLocalizedExperiences(experienceContent()),
} satisfies Portfolio;

function skillGroupLabels() {
	return {
		"programming-languages": "Programming",
		backend: "Backend",
		frontend: "Frontend",
		"mobile-desktop": "Apps",
		databases: "Data & BaaS",
		"ai-integration": "AI Integration",
		devops: "DevOps",
		"cloud-network": "Cloud & Network",
		"game-development": "Games & 3D",
		platform: "Platforms",
		"system-administration": "Servers",
		practices: "Practices",
		hermes: "Project management method",
	} satisfies LocalizedSkillGroupLabels;
}

function experienceContent() {
	return {
		work: {
			freelance: "Freelance",
			switzerland: "Switzerland",
			hybrid: "Remote and on-site",
			remote: "Fully remote",
		},
		"mihos-lead-engineer": {
			role: "Lead Engineer",
			description: "Development of an AI-powered sales coaching platform that transcribes in-person meetings and turns customer objections into role-play exercises.",
		},
		"muum-software-engineer": {
			role: "Software Engineer",
			description: "Development of a breathwork app for iOS and watchOS with real-time heart rate (HR) and heart rate variability (HRV) monitoring.",
		},
		"confidential-client-software-engineer": {
			title: "Confidential Client",
			role: "Software Engineer",
			description: "Design and development of a distributed cryptocurrency arbitrage platform.",
		},
		"new-tells-studio-frontend-developer": {
			role: "Frontend Developer",
			description: "Development of a responsive portfolio for a motion design studio, integrating its designs and animations.",
		},
		"max-remy-dev-founder": {
			role: "Founder",
			description: "Establishment and management of a sole proprietorship providing IT services and software development.",
		},
		"various-clients-freelance-developer": {
			title: "Independent Developer",
			role: "Umbrella Company",
			description: "Development of backend services, automation tools, websites, mobile apps and games for local clients, directly or through an agency.",
		},
		"self-taught-junior-developer": {
			title: "Modding and First Projects",
			description: "Learning to code through video game modding, followed by game and software development and contributions to other projects.",
		},
		"self-taught-computing-beginnings": {
			title: "Discovering Computing",
			description: "First hands-on experience with Windows, games, software and PC hardware at the age of eight.",
		},
	} satisfies LocalizedExperienceContent;
}
