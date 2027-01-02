import assert from "node:assert/strict";
import test from "node:test";
import { locales } from "@/src/lib/i18n/config.ts";
import { getDictionary } from "@/src/lib/i18n/dictionaries.ts";
import { formatPortfolioDate, formatSideProjectDate, isValidPortfolioDate } from "@/src/lib/i18n/format.ts";

// TEST FOR DATE PRECISION AND MONTH BOUNDARIES
test("rejects impossible months and dates with the wrong precision", () => {
	// ACT & ASSERT - REJECT MALFORMED MONTHS AND MISMATCHED PRECISION
	for (const date of ["2026", "2026-00", "2026-13", "2026-1", "2026-01-01"]) assert.equal(isValidPortfolioDate(date, "month"), false);

	assert.equal(isValidPortfolioDate("2026-01", "year"), false);

	// ACT & ASSERT - ACCEPT DECEMBER AND REJECT MONTH THIRTEEN DURING FORMATTING
	assert.equal(isValidPortfolioDate("2026-12", "month"), true);
	assert.throws(() => formatPortfolioDate("en", "2026-13", "month"), /Invalid portfolio date/);
});

// TEST FOR UTC DATES ACROSS THE NEW YEAR
test("keeps project dates in UTC across a year boundary", () => {
	// ARRANGE - CHOOSE A LOCAL TIMESTAMP THAT FALLS IN JANUARY UTC
	const timestamp = "2025-12-31T23:30:00-02:00";

	// ACT & ASSERT - FORMAT THE JANUARY DATES IN THREE LANGUAGES
	assert.equal(formatSideProjectDate("fr", timestamp), "Janv. 2026");
	assert.equal(formatSideProjectDate("en", timestamp), "Jan 2026");
	assert.equal(formatPortfolioDate("de", "2026-01", "month", "long"), "Januar 2026");
});

// TEST FOR LOCALIZED SKILL LABELS WITH STABLE IDENTIFIERS
test("localizes skill labels without changing the technology IDs or their order", () => {
	// ARRANGE - DEFINE THE TRANSLATED LABELS AND REFERENCE GROUPS
	const labels = { en: "REST APIs", fr: "API REST", de: "REST-APIs" };
	const groups = getDictionary("en").portfolio.skillGroups;

	for (const locale of locales) {
		// ACT - LOAD THE SKILL GROUPS FOR THIS LOCALE
		const translated = getDictionary(locale).portfolio.skillGroups;

		// ASSERT - COMPARE GROUP ORDER WITH ENGLISH
		assert.deepEqual(translated.map((group) => group.id), groups.map((group) => group.id));

		// ASSERT - CHECK TECHNOLOGY ORDER AND TRANSLATED LABELS
		const skills = translated.flatMap((group) => group.skills);
		assert.deepEqual(skills.map((skill) => skill.id), groups.flatMap((group) => group.skills.map((skill) => skill.id)));
		assert.equal(skills.find((skill) => skill.id === "REST APIs")?.label, labels[locale]);
		assert.equal(skills.find((skill) => skill.id === "MCP")?.label, "MCP");
	}
});

// TEST FOR PROFICIENCY LEVELS AND COMPREHENSION-ONLY SKILLS
test("keeps proficiency codes and comprehension-only skills consistent across languages", () => {
	// ARRANGE - DEFINE THE PROFICIENCY LABELS FOR EACH LANGUAGE
	const levels = {
		en: ["Native", "Intermediate (B1+)", "Beginner (A1)"],
		fr: ["Langue maternelle", "Intermédiaire (B1+)", "Débutant (A1)"],
		de: ["Muttersprache", "Mittelstufe (B1+)", "Anfänger (A1)"],
	};

	for (const locale of locales) {
		// ACT - READ THE LOCALIZED LANGUAGE ENTRIES
		const { languages } = getDictionary(locale).portfolio;

		// ASSERT - VERIFY LEVELS AND SUPPORTED CAPABILITIES
		assert.deepEqual(languages.map(({ level }) => level), levels[locale]);
		assert.deepEqual(languages.map(({ capabilities }) => capabilities.map((skill) => skill.id)), [
			["listening", "reading", "speaking", "writing"],
			["listening", "reading", "speaking", "writing"],
			["listening", "reading"],
		]);
	}
});

// TEST FOR LOCALIZED EXPERIENCE DETAILS AND SHARED DATES
test("combines localized roles and work contexts with shared employers and dates", () => {
	// ARRANGE - DEFINE CLIENT NAMES AND REMOTE WORK LABELS
	const clients = { en: "Confidential Client", fr: "Client confidentiel", de: "Vertraulicher Kunde" };
	const remote = { en: "Fully remote", fr: "Télétravail intégral", de: "Vollständig remote" };

	for (const locale of locales) {
		// ACT - LOOK UP THE LOCALIZED EXPERIENCE HISTORY
		const { experiences } = getDictionary(locale).portfolio;
		const client = experiences.find(({ id }) => id === "confidential-client-software-engineer");

		// ASSERT - CHECK CLIENT LABELS AND THE SHARED EMPLOYER
		assert.equal(client?.title, clients[locale]);
		assert.equal(client?.context?.[1], remote[locale]);
		assert.equal(experiences.find(({ id }) => id === "mihos-lead-engineer")?.title, "MIHOS");

		// ASSERT - VERIFY THE EARLIEST ENTRY HAS ONLY A YEAR AND NO ROLE OR CONTEXT
		const firstSteps = experiences.find(({ id }) => id === "self-taught-computing-beginnings");
		assert.ok(firstSteps);
		assert.equal(firstSteps.role, undefined);
		assert.equal(firstSteps.context, undefined);
		assert.equal(formatPortfolioDate(locale, firstSteps.startDate, firstSteps.datePrecision), "2010");
	}
});
