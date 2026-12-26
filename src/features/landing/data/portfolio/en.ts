import { createLocalizedExperiences, type LocalizedExperienceContent } from "@/src/features/landing/data/portfolio/shared/experiences";
import { createLanguages } from "@/src/features/landing/data/portfolio/shared/languages";
import { sharedPortfolioDetails } from "@/src/features/landing/data/portfolio/shared/portfolio-details";
import { createSkillGroups, type LocalizedSkillGroupLabels } from "@/src/features/landing/data/portfolio/shared/skill-groups";

import type { Portfolio } from "@/src/types/portfolio";

export const portfolioEn = {
	...sharedPortfolioDetails,
	role: "Software Engineer | FullStack Developer | Mountain Athlete",
	location: "Moudon, Vaud, Switzerland",
	summary: "A Swiss Army Knife in tech with +10 years of experience.\nFreelance and entirely self-taught, with no formal degree.",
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
		"programming-languages": "Programming Languages",
		backend: "Backend",
		frontend: "Frontend",
		"mobile-desktop": "Mobile & Desktop",
		databases: "Databases & BaaS",
		"ai-integration": "AI Integration",
		"devops-cloud": "DevOps & Cloud",
		"game-development": "Game Development & 3D",
		platform: "Platforms",
		practices: "Engineering Practices",
		"system-administration": "System Administration",
	} satisfies LocalizedSkillGroupLabels;
}

function experienceContent() {
	return {
		"mihos-lead-engineer": {
			role: "Lead Engineer",
			employmentType: "Freelance",
			location: "Remote, On-site",
			description: "Built an AI sales coaching platform that transcribes in-person meetings and turns customer objections into role-play exercises.",
		},
		"muum-software-engineer": {
			role: "Software Engineer",
			employmentType: "Freelance",
			location: "Remote, On-site",
			description: "Built a Swift/SwiftUI breathwork app for iOS and watchOS, integrating Apple Watch, Garmin, HealthKit, and real-time HR/HRV biofeedback.",
		},
		"confidential-client-software-engineer": {
			company: "Confidential Client",
			role: "Software Engineer",
			employmentType: "Freelance",
			location: "Fully remote",
			description: "Designed and built a distributed cryptocurrency arbitrage platform using C#, ASP.NET Core, MAUI, Docker, Grafana, and Prometheus.",
		},
		"new-tells-studio-frontend-developer": {
			role: "Frontend Developer",
			employmentType: "Freelance",
			location: "Fully remote",
			description: "Built a responsive Next.js portfolio from Figma, with Rive animations for a motion design company.",
		},
		"max-remy-dev-founder": {
			role: "Founder",
			location: "Switzerland - Fully remote",
			description: "Operate an individual company offering freelance services in IT.",
		},
		"various-clients-freelance-developer": {
			company: "Direct Clients and Agency Assignments",
			role: "Independent Developer, Umbrella Company",
			location: "Switzerland - Remote, On-site",
			description: "Delivered backend, automation, web, mobile, and game jobs for local clients and assignments passed on by an agency.",
		},
		"self-taught-junior-developer": {
			company: "Personal Projects",
			role: "Junior Developer",
			location: "Switzerland",
			description: "Self-taught start in computing: modding existing games and building games, learning how PCs and software work, writing software and contributing to projects.",
		},
		"self-taught-computing-beginnings": {
			company: "Personal Learning",
			role: "Computing Beginnings",
			location: "Switzerland",
			description: "Discovered computing from the age of 8: exploring Windows, hardware, software, and games, with first hands-on technical tinkering before learning to code.",
		},
	} satisfies LocalizedExperienceContent;
}
