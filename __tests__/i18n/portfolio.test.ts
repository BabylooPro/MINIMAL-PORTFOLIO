import assert from "node:assert/strict";
import test from "node:test";
import { locales } from "@/src/lib/i18n/config.ts";
import { getDictionary } from "@/src/lib/i18n/dictionaries.ts";
import { formatPortfolioDate } from "@/src/lib/i18n/format.ts";

test("localizes skill labels without changing the technology IDs or their order", () => {
	const labels = { en: "REST APIs", fr: "API REST", de: "REST-APIs" };
	const groups = getDictionary("en").portfolio.skillGroups;
	for (const locale of locales) {
		const translated = getDictionary(locale).portfolio.skillGroups;
		assert.deepEqual(translated.map((group) => group.id), groups.map((group) => group.id));
		const skills = translated.flatMap((group) => group.skills);
		assert.deepEqual(skills.map((skill) => skill.id), groups.flatMap((group) => group.skills.map((skill) => skill.id)));
		assert.equal(skills.find((skill) => skill.id === "REST APIs")?.label, labels[locale]);
		assert.equal(skills.find((skill) => skill.id === "MCP")?.label, "MCP");
	}
});

test("keeps proficiency codes and comprehension-only skills consistent across languages", () => {
	const levels = {
		en: ["Native", "Intermediate (B1+)", "Beginner (A1)"],
		fr: ["Langue maternelle", "Intermédiaire (B1+)", "Débutant (A1)"],
		de: ["Muttersprache", "Mittelstufe (B1+)", "Anfänger (A1)"],
	};
	for (const locale of locales) {
		const { languages } = getDictionary(locale).portfolio;
		assert.deepEqual(languages.map(({ level }) => level), levels[locale]);
		assert.deepEqual(languages.map(({ capabilities }) => capabilities.map((skill) => skill.id)), [
			["listening", "reading", "speaking", "writing"],
			["listening", "reading", "speaking", "writing"],
			["listening", "reading"],
		]);
	}
});

test("combines localized roles and work contexts with shared employers and dates", () => {
	const clients = { en: "Confidential Client", fr: "Client confidentiel", de: "Vertraulicher Kunde" };
	const remote = { en: "Fully remote", fr: "Télétravail intégral", de: "Vollständig remote" };
	for (const locale of locales) {
		const { experiences } = getDictionary(locale).portfolio;
		const client = experiences.find(({ id }) => id === "confidential-client-software-engineer");
		assert.equal(client?.title, clients[locale]);
		assert.equal(client?.context?.[1], remote[locale]);
		assert.equal(experiences.find(({ id }) => id === "mihos-lead-engineer")?.title, "MIHOS");

		const firstSteps = experiences.find(({ id }) => id === "self-taught-computing-beginnings");
		assert.ok(firstSteps);
		assert.equal(firstSteps.role, undefined);
		assert.equal(firstSteps.context, undefined);
		assert.equal(formatPortfolioDate(locale, firstSteps.startDate, firstSteps.datePrecision), "2010");
	}
});
