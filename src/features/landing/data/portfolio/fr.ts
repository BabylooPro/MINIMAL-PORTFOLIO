import { createLocalizedExperiences, type LocalizedExperienceContent } from "@/src/features/landing/data/portfolio/shared/experiences";
import { createLanguages } from "@/src/features/landing/data/portfolio/shared/languages";
import { sharedPortfolioDetails } from "@/src/features/landing/data/portfolio/shared/portfolio-details";
import { createSkillGroups, type LocalizedSkillGroupLabels } from "@/src/features/landing/data/portfolio/shared/skill-groups";

import type { Portfolio } from "@/src/types/portfolio";

export const portfolioFr = {
	...sharedPortfolioDetails,
	role: "Ingénieur logiciel | Développeur FullStack | Athlète de montagne",
	location: "Moudon, Vaud, Suisse",
	summary: "Un couteau suisse de l’informatique, avec +10 ans d’expérience.\nFreelance et entièrement autodidacte, sans diplôme.",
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
		"programming-languages": "Langages de programmation",
		backend: "Backend",
		frontend: "Frontend",
		"mobile-desktop": "Mobile et desktop",
		databases: "Bases de données et BaaS",
		"ai-integration": "Intégration IA",
		"devops-cloud": "DevOps et cloud",
		"game-development": "Développement de jeux et 3D",
		platform: "Plateformes",
		practices: "Pratiques d'ingénierie",
		"system-administration": "Administration système",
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
		"mihos-lead-engineer": {
			role: "Lead Engineer",
			employmentType: "Freelance",
			location: "À distance, sur site",
			description: "Développement d'une plateforme de coaching commercial par IA qui transcrit les entretiens de vente et transforme les objections des clients en jeux de rôle.",
		},
		"muum-software-engineer": {
			role: "Ingénieur logiciel",
			employmentType: "Freelance",
			location: "À distance, sur site",
			description: "Développement d’une application de respiration en Swift/SwiftUI pour iOS et watchOS, intégrant Apple Watch, Garmin, HealthKit et le biofeedback HR/HRV en temps réel.",
		},
		"confidential-client-software-engineer": {
			company: "Client confidentiel",
			role: "Ingénieur logiciel",
			employmentType: "Freelance",
			location: "Télétravail intégral",
			description: "Conception et développement d’une plateforme distribuée d’arbitrage de cryptomonnaies avec C#, ASP.NET Core, MAUI, Docker, Grafana et Prometheus.",
		},
		"new-tells-studio-frontend-developer": {
			role: "Développeur frontend",
			employmentType: "Freelance",
			location: "Télétravail intégral",
			description: "Création d’un portfolio Next.js responsive à partir de Figma, avec des animations Rive, pour une entreprise de motion design.",
		},
		"max-remy-dev-founder": {
			role: "Fondateur",
			location: "Suisse - Télétravail intégral",
			description: "Gestion d’une entreprise individuelle proposant des services freelance en informatique.",
		},
		"various-clients-freelance-developer": {
			company: "Clients directs et missions d’agence",
			role: "Développeur indépendant, portage salarial",
			location: "Suisse - À distance, sur site",
			description: "Prestations backend, automatisation, web, mobiles et jeux, pour des clients locaux et des missions confiées par une agence.",
		},
		"self-taught-junior-developer": {
			company: "Projets personnels",
			role: "Développeur junior",
			location: "Suisse",
			description: "Apprentissage autodidacte de l’informatique : modding de jeux existants et création de jeux, compréhension du fonctionnement des PC et des logiciels, développement de logiciels et contributions à des projets.",
		},
		"self-taught-computing-beginnings": {
			company: "Apprentissage personnel",
			role: "Débuts en informatique",
			location: "Suisse",
			description: "Découverte de l’informatique dès l’âge de 8 ans : exploration de Windows, du matériel, des logiciels et des jeux, premières manipulations techniques avant d’apprendre à coder.",
		},
	} satisfies LocalizedExperienceContent;
}
