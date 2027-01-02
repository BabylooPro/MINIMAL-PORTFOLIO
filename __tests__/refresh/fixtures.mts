import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { GeneratedSideProject } from "@/src/types/side-projects.ts";

export const configuration = {
	repositories: [
		{ githubUser: "example-user", name: "project-one" },
		{ githubUser: "example-user", name: "project-two" },
	],
};

type Repository = {
	name: string;
	html_url: string;
	homepage: string | null;
	description: string;
	language: string;
	created_at: string;
	topics: string[];
	fork: boolean;
	archived: boolean;
	disabled: boolean;
};

type FixtureOptions = {
	config?: typeof configuration;
	existingSnapshot?: GeneratedSideProject[];
};

export function repository(name: string, { githubUser = "example-user", ...overrides }: Partial<Repository> & { githubUser?: string } = {}): Repository {
	return {
		name,
		html_url: `https://github.com/${githubUser}/${name}`,
		homepage: null,
		description: `${name} description`,
		language: "TypeScript",
		created_at: "2026-01-01T12:00:00Z",
		topics: ["portfolio", "typescript", "static", "unused"],
		fork: false,
		archived: false,
		disabled: false,
		...overrides,
	};
}

export function snapshot() {
	return configuration.repositories.map((selection) => ({
		slug: `${selection.githubUser}/${selection.name}`,
		name: selection.name,
		repositoryUrl: `https://github.com/${selection.githubUser}/${selection.name}`,
		homepageUrl: null,
		githubDescription: `${selection.name} description`,
		primaryLanguage: "TypeScript",
		createdAt: "2026-01-01T12:00:00Z",
		topics: ["portfolio", "static", "typescript"],
	}));
}

async function fixture({ config = configuration, existingSnapshot }: FixtureOptions = {}) {
	const projectDirectory = await mkdtemp(path.join(tmpdir(), "side-projects-"));

	await mkdir(path.join(projectDirectory, "config"), { recursive: true });
	await writeFile(path.join(projectDirectory, "config", "side-projects.json"), `${JSON.stringify(config)}\n`, "utf8");

	if (existingSnapshot !== undefined) {
		await mkdir(path.join(projectDirectory, "src", "features", "landing", "generated"), { recursive: true });
		await writeFile(path.join(projectDirectory, "src", "features", "landing", "generated", "side-projects.json"), `${JSON.stringify(existingSnapshot)}\n`, "utf8");
	}

	return projectDirectory;
}

export function response(body, status = 200, headers = {}) {
	return new Response(JSON.stringify(body), { status, headers });
}

export function rejectOnAbort(signal: AbortSignal): Promise<never> {
	return new Promise((_, reject) => {
		signal.addEventListener("abort", () => {
			const error = new Error("aborted");
			error.name = "AbortError";
			reject(error);
		});
	});
}

export async function withFixture(options, callback) {
	const projectDirectory = await fixture(options);

	try {
		await callback(projectDirectory);
	} finally {
		await rm(projectDirectory, { recursive: true, force: true });
	}
}
