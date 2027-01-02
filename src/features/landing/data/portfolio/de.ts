import { createLocalizedExperiences, type LocalizedExperienceContent } from "@/src/features/landing/data/portfolio/shared/experiences";
import { createLanguages } from "@/src/features/landing/data/portfolio/shared/languages";
import {
	createProfileTitles, experienceYears, publicLocation,
	sharedPortfolioDetails, specialization,
} from "@/src/features/landing/data/portfolio/shared/portfolio-details";
import { createSkillGroups, type LocalizedSkillGroupLabels } from "@/src/features/landing/data/portfolio/shared/skill-groups";

import type { Portfolio } from "@/src/types/portfolio";

const freelance = { noun: "Freiberufler", adjective: "Freiberuflicher" };
const developer = `${specialization}-Entwickler`;
const location = { ...publicLocation, canton: "Waadt", country: "Schweiz" };

export const portfolioDe = {
	...sharedPortfolioDetails,
	jobTitle: `${specialization}-Softwareingenieur`,
	sport: "Bergsportler",
	roleAliases: `Softwareentwickler, ${developer}`,
	location,
	summary: `Ein Schweizer Taschenmesser der IT mit über ${experienceYears} Jahren Erfahrung.\n${freelance.noun} und Autodidakt, ohne formalen Abschluss.`,
	meta: {
		...createProfileTitles(developer, `in der ${location.country}`),
		description: `${freelance.adjective} ${developer} mit Sitz im Kanton ${location.canton}, ${location.country}. Über ${experienceYears} Jahre Erfahrung in der Softwareentwicklung.`,
		socialImageAlt: `Porträt von ${sharedPortfolioDetails.name} mit Schwimmbrille und erhobenem Daumen.`,
	},
	skillGroups: createSkillGroups(skillGroupLabels()),
	languages: createLanguages({
		french: { label: "Französisch", level: "Muttersprache" },
		english: { label: "Englisch", level: "Mittelstufe" },
		german: { label: "Deutsch", level: "Anfänger" },
		capabilities: { listening: "Hören", reading: "Lesen", speaking: "Sprechen", writing: "Schreiben" },
	}),
	experiences: createLocalizedExperiences(experienceContent()),
} satisfies Portfolio;

function skillGroupLabels() {
	return {
		"programming-languages": "Sprachen",
		backend: "Backend",
		frontend: "Frontend",
		"mobile-desktop": "Apps",
		databases: "Daten & BaaS",
		"ai-integration": "KI-Integration",
		devops: "DevOps",
		"cloud-network": "Cloud & Netz",
		"game-development": "Spiele & 3D",
		platform: "Plattformen",
		"system-administration": "Server",
		practices: "Methoden",
		hermes: "Projektmanagementmethode",
		terms: {
			"LLM APIs": "LLM-APIs",
			"Conversational AI": "Konversationelle KI",
			"REST APIs": "REST-APIs",
			"Agile/Scrum": "Agil/Scrum",
			"Linux Server": "Linux-Server",
			"Dedicated Servers": "Dedizierte Server",
		},
	} satisfies LocalizedSkillGroupLabels;
}

function experienceContent() {
	return {
		work: {
			freelance: "Freiberuflich",
			switzerland: "Schweiz",
			hybrid: "Remote und vor Ort",
			remote: "Vollständig remote",
		},
		"mihos-lead-engineer": {
			role: "Technischer Leiter",
			description: "Entwicklung einer KI-gestützten Plattform für Vertriebscoaching, die persönliche Kundengespräche transkribiert und Kundeneinwände in Rollenspiele umwandelt.",
		},
		"muum-software-engineer": {
			role: "Software Engineer",
			description: "Entwicklung einer Atemtrainings-App für iOS und watchOS mit Echtzeitüberwachung der Herzfrequenz (HR) und der Herzfrequenzvariabilität (HRV).",
		},
		"confidential-client-software-engineer": {
			title: "Vertraulicher Kunde",
			role: "Software Engineer",
			description: "Konzeption und Entwicklung einer verteilten Plattform für Kryptowährungsarbitrage.",
		},
		"new-tells-studio-frontend-developer": {
			role: "Frontend-Entwickler",
			description: "Entwicklung eines responsiven Portfolios für ein Motion-Design-Studio mit Integration der Designvorlagen und Animationen.",
		},
		"max-remy-dev-founder": {
			role: "Gründer",
			description: "Gründung und Führung eines Einzelunternehmens für IT-Dienstleistungen und Softwareentwicklung.",
		},
		"various-clients-freelance-developer": {
			title: "Selbstständiger Entwickler",
			role: "Personalverleih",
			description: "Entwicklung von Backend-Diensten, Automatisierungstools, Websites, mobilen Apps und Spielen für lokale Kunden, direkt oder über eine Agentur.",
		},
		"self-taught-junior-developer": {
			title: "Modding und erste Projekte",
			description: "Erlernen der Programmierung durch das Modding von Videospielen. Entwicklung eigener Spiele und Software sowie Mitarbeit an weiteren Projekten.",
		},
		"self-taught-computing-beginnings": {
			title: "Erste Erfahrungen mit Informatik",
			description: "Erste praktische Erfahrungen mit Windows, Spielen, Software und PC-Komponenten im Alter von acht Jahren.",
		},
	} satisfies LocalizedExperienceContent;
}
