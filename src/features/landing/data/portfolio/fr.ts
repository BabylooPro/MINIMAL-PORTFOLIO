import { createLocalizedExperiences, type LocalizedExperienceContent } from "@/src/features/landing/data/portfolio/shared/experiences";
import { createLanguages } from "@/src/features/landing/data/portfolio/shared/languages";
import {
	createProfileTitles, experienceYears, freelance,
	publicLocation, sharedPortfolioDetails, specialization,
} from "@/src/features/landing/data/portfolio/shared/portfolio-details";
import { createSkillGroups, type LocalizedSkillGroupLabels } from "@/src/features/landing/data/portfolio/shared/skill-groups";

import type { Portfolio } from "@/src/types/portfolio";

const developer = `Développeur ${specialization}`;
const location = { ...publicLocation, country: "Suisse" };

export const portfolioFr = {
	...sharedPortfolioDetails,
	jobTitle: `Ingénieur Logiciel ${specialization}`,
	sport: "Athlète de montagne",
	roleAliases: developer,
	location,
	summary: `Un couteau suisse de l’informatique, avec +${experienceYears} ans d’expérience.\n${freelance} et entièrement autodidacte, sans diplôme.`,
	meta: {
		...createProfileTitles(developer, `en ${location.country}`),
		description: `${developer} ${freelance.toLowerCase()} basé dans le canton de ${location.canton}, en ${location.country}. Plus de ${experienceYears} ans d’expérience en développement logiciel.`,
		socialImageAlt: `Portrait de ${sharedPortfolioDetails.name} portant des lunettes de natation et faisant un pouce levé.`,
	},
	skillGroups: createSkillGroups(skillGroupLabels()),
	languages: createLanguages({
		french: { label: "Français", level: "Langue maternelle" },
		english: { label: "Anglais", level: "Intermédiaire" },
		german: { label: "Allemand", level: "Débutant" },
		capabilities: { listening: "Écouter", reading: "Lire", speaking: "Parler", writing: "Écrire" },
	}),
	experiences: createLocalizedExperiences(experienceContent()),
} satisfies Portfolio;

function skillGroupLabels() {
	return {
		"programming-languages": "Langages",
		backend: "Backend",
		frontend: "Frontend",
		"mobile-desktop": "Applications",
		databases: "Données & BaaS",
		"ai-integration": "Intégration IA",
		devops: "DevOps",
		"cloud-network": "Cloud et réseau",
		"game-development": "Jeux et 3D",
		platform: "Plateformes",
		"system-administration": "Serveurs",
		practices: "Pratiques",
		hermes: "Méthode de gestion de projet",
		terms: {
			"LLM APIs": "API de LLM",
			"Conversational AI": "IA conversationnelle",
			"REST APIs": "API REST",
			"Linux Server": "Serveurs Linux",
			"Dedicated Servers": "Serveurs dédiés",
		},
	} satisfies LocalizedSkillGroupLabels;
}

function experienceContent() {
	return {
		work: {
			freelance: "Freelance",
			switzerland: "Suisse",
			hybrid: "Télétravail et présentiel",
			remote: "Télétravail intégral",
		},
		"mihos-lead-engineer": {
			role: "Responsable technique",
			description: "Développement d\u2019une plateforme de coaching commercial qui utilise l\u2019IA pour transcrire les rendez-vous en présentiel et transformer les objections des clients en jeux de rôle.",
		},
		"muum-software-engineer": {
			role: "Ingénieur logiciel",
			description: "Développement d\u2019une application de respiration pour iOS et watchOS avec suivi en temps réel de la fréquence cardiaque (HR) et de sa variabilité (HRV).",
		},
		"confidential-client-software-engineer": {
			title: "Client confidentiel",
			role: "Ingénieur logiciel",
			description: "Conception et développement d\u2019une plateforme distribuée d\u2019arbitrage de cryptomonnaies.",
		},
		"new-tells-studio-frontend-developer": {
			role: "Développeur frontend",
			description: "Intégration des maquettes et des animations du studio de motion design dans un portfolio responsive.",
		},
		"max-remy-dev-founder": {
			role: "Fondateur",
			description: "Création et gestion d\u2019une entreprise individuelle de services informatiques et de développement logiciel.",
		},
		"various-clients-freelance-developer": {
			title: "Développeur indépendant",
			role: "Portage salarial",
			description: "Développement de services backend, d\u2019outils d\u2019automatisation, de sites web, d\u2019applications mobiles et de jeux pour des clients locaux, en direct ou via une agence.",
		},
		"self-taught-junior-developer": {
			title: "Modding et premiers projets",
			description: "Apprentissage de la programmation par le modding de jeux vidéo. Création de jeux et de logiciels, puis contribution à d\u2019autres projets.",
		},
		"self-taught-computing-beginnings": {
			title: "Découverte de l\u2019informatique",
			description: "Premiers pas dès l\u2019âge de 8 ans avec Windows, les jeux, les logiciels et les composants d\u2019un PC.",
		},
	} satisfies LocalizedExperienceContent;
}
