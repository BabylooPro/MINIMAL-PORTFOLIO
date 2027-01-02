import sideProjects from "@/src/features/landing/generated/side-projects.json";
import { dictionaries } from "@/src/lib/i18n/dictionaries";
import { isValidPortfolioDate } from "@/src/lib/i18n/format";
import { validateSideProjectTranslations } from "@/src/lib/i18n/side-projects-validation";

import type { Portfolio } from "@/src/types/portfolio";

function assertNoEmptyStrings(value: unknown, path: string): void {
	if (typeof value === "string" && value.trim().length === 0) throw new Error(`Empty string in ${path}.`);

	if (!value || typeof value !== "object") return;

	if (Array.isArray(value)) {
		for (const [index, item] of value.entries()) assertNoEmptyStrings(item, `${path}[${index}]`);
		return;
	}

	for (const [key, item] of Object.entries(value)) assertNoEmptyStrings(item, `${path}.${key}`);
}

function assertNoDuplicateIds(ids: readonly string[], description: string): void {
	if (new Set(ids).size !== ids.length) throw new Error(`Duplicate ${description} IDs.`);
}

function assertEqualValues(expected: readonly string[], actual: readonly string[], description: string, locale: string): void {
	if (expected.length !== actual.length || expected.some((value, index) => value !== actual[index]))
		throw new Error(`${description} must match English in ${locale}.`);
}

function assertEqualDateData(expected: Portfolio, actual: Portfolio, locale: string): void {
	const hasMatchingDates = expected.experiences.every((experience, index) => {
		const translatedExperience = actual.experiences[index];

		return (
			experience.startDate === translatedExperience?.startDate &&
			experience.endDate === translatedExperience?.endDate &&
			experience.datePrecision === translatedExperience?.datePrecision
		);
	});

	if (!hasMatchingDates) throw new Error(`Experience dates must match English in ${locale}.`);
}

function assertEqualTechnologies(expected: Portfolio, actual: Portfolio, locale: string): void {
	const expectedSkills = expected.skillGroups.flatMap((skillGroup) => skillGroup.skills);
	const actualSkills = actual.skillGroups.flatMap((skillGroup) => skillGroup.skills);
	assertEqualValues(expectedSkills.map((skill) => skill.id), actualSkills.map((skill) => skill.id), "Technologies", locale);
}

function validatePortfolio(locale: string, portfolio: Portfolio): void {
	assertNoEmptyStrings(portfolio, `portfolio.${locale}`);
	assertNoDuplicateIds(portfolio.experiences.map((experience) => experience.id), `experience for ${locale}`);
	assertNoDuplicateIds(portfolio.skillGroups.map((skillGroup) => skillGroup.id), `skill group for ${locale}`);

	for (const { id, startDate, endDate, datePrecision } of portfolio.experiences) {
		if (!isValidPortfolioDate(startDate, datePrecision)) throw new Error(`Invalid start date for ${id} in ${locale}.`);
		if (endDate !== null && !isValidPortfolioDate(endDate, datePrecision)) throw new Error(`Invalid end date for ${id} in ${locale}.`);
	}
}

export function validateDictionaries(): void {
	const englishPortfolio = dictionaries.en.portfolio;
	const englishExperienceIds = englishPortfolio.experiences.map((experience) => experience.id);
	const englishSkillGroupIds = englishPortfolio.skillGroups.map((skillGroup) => skillGroup.id);
	const englishUrls = englishPortfolio.links.map((link) => link.href);

	for (const [locale, { messages, portfolio }] of Object.entries(dictionaries)) {
		assertNoEmptyStrings(messages, `messages.${locale}`);
		validatePortfolio(locale, portfolio);

		assertEqualValues(englishExperienceIds, portfolio.experiences.map(({ id }) => id), "Experience order and IDs", locale);
		assertEqualValues(englishSkillGroupIds, portfolio.skillGroups.map(({ id }) => id), "Skill group order and IDs", locale);
		assertEqualValues(englishUrls, portfolio.links.map(({ href }) => href), "Link URLs", locale);
		assertEqualDateData(englishPortfolio, portfolio, locale);
		assertEqualTechnologies(englishPortfolio, portfolio, locale);
	}

	validateSideProjectTranslations(sideProjects, Object.fromEntries(
		Object.entries(dictionaries).map(([locale, dictionary]) => [
			locale,
			dictionary.messages.sideProjects.projects,
		]),
	));
}
