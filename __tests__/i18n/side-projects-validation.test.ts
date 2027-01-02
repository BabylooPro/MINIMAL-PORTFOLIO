import assert from "node:assert/strict";
import test from "node:test";

import { formatSideProjectDate } from "@/src/lib/i18n/format.ts";
import { validateSideProjectTranslations } from "@/src/lib/i18n/side-projects-validation.ts";

const projects = [{ slug: "project-one" }, { slug: "project-two" }];

// TEST FOR LOCALIZED PROJECT DATES AT A UTC YEAR BOUNDARY
test("Side Project dates show the localized month and year in UTC", () => {
	// ARRANGE - CHOOSE A JANUARY TIMESTAMP STILL IN DECEMBER UTC
	const timestamp = "2025-01-01T00:30:00+01:00";

	// ACT & ASSERT - FORMAT DECEMBER IN ENGLISH, FRENCH AND GERMAN
	assert.equal(formatSideProjectDate("en", timestamp), "Dec 2024");
	assert.equal(formatSideProjectDate("fr", timestamp), "Déc. 2024");
	assert.equal(formatSideProjectDate("de", timestamp), "Dez. 2024");
});

// TEST FOR MISSING PROJECT TRANSLATIONS
test("Side Project translations reject a missing localized project", () => {
	// ACT & ASSERT - REJECT A LOCALE THAT OMITS A CONFIGURED PROJECT
	assert.throws(
		() =>
			validateSideProjectTranslations(projects, {
				en: {
					"project-one": { title: "Project one", description: "Description" },
				},
			}),
		/Missing Side Project translation for "project-two" in en\./,
	);
});

// TEST FOR UNEXPECTED PROJECT TRANSLATIONS
test("Side Project translations require the configured project set only", () => {
	// ACT & ASSERT - REJECT AN EXTRA PROJECT OUTSIDE THE CONFIGURED SET
	assert.throws(
		() =>
			validateSideProjectTranslations(projects, {
				en: {
					"project-one": { title: "Project one", description: "Description" },
					"project-two": { title: "Project two", description: "Description" },
					"project-three": { title: "Project three", description: "Description" },
				},
			}),
		/Unexpected Side Project translation in en: project-three\./,
	);
});
