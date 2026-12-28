import type { Language } from "@/src/types/portfolio";

const comprehension = ["listening", "reading"] as const;
const allCapabilities = [...comprehension, "speaking", "writing"] as const;

const languages = [
	{ id: "french", level: null, capabilities: allCapabilities },
	{ id: "english", level: "B1+", capabilities: allCapabilities },
	{ id: "german", level: "A1", capabilities: comprehension },
] as const;

type LocalizedLanguages = Record<(typeof languages)[number]["id"], Pick<Language, "label" | "level">> & {
	capabilities: Record<(typeof allCapabilities)[number], string>;
};

export function createLanguages(labels: LocalizedLanguages): Language[] {
	return languages.map(({ id, level, capabilities }) => ({
		id,
		label: labels[id].label,
		level: level ? `${labels[id].level} (${level})` : labels[id].level,
		capabilities: capabilities.map((key) => ({ id: key, label: labels.capabilities[key], icon: key })),
	}));
}
