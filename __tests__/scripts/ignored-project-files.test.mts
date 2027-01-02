import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { getIgnoredProjectFiles } from "@/scripts/ignored-project-files.mts";
import { removeFinderMetadata } from "@/scripts/prerender/validation.mts";

const projectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// TEST FOR IGNORED FILES IN PROJECT AND PUBLIC PATHS
test("identifies ignored public files from the project's .gitignore rules", async () => {
	// ACT - MATCH CANDIDATE PATHS AGAINST THE PROJECT IGNORE RULES
	const ignoredFiles = await getIgnoredProjectFiles(projectDirectory, [
		path.join(projectDirectory, "default.profraw"),
		path.join(projectDirectory, "public/.DS_Store"),
		path.join(projectDirectory, "public/default.profraw"),
		path.join(projectDirectory, "public/favicon.png"),
	]);

	// ASSERT - EXPECT ONLY IGNORED PATHS IN SORTED ORDER
	assert.deepEqual(ignoredFiles, ["default.profraw", "public/.DS_Store", "public/default.profraw"]);
});

// TEST FOR FINDER METADATA CLEANUP
test("removes Finder metadata without removing public assets", async (t) => {
	// ARRANGE - WRITE A PUBLIC ASSET AND FINDER METADATA TOGETHER
	const directory = await mkdtemp(path.join(tmpdir(), "remove-finder-metadata-"));
	t.after(async () => await rm(directory, { force: true, recursive: true }));

	const assetPath = path.join(directory, "favicon.png");
	const metadataPath = path.join(directory, ".DS_Store");

	await Promise.all([
		writeFile(assetPath, "asset"),
		writeFile(metadataPath, "metadata"),
	]);

	// ACT - REMOVE FINDER METADATA
	await removeFinderMetadata(directory);

	// ASSERT - VERIFY THE ASSET CONTENT IS INTACT
	assert.equal(await readFile(assetPath, "utf8"), "asset");

	// ACT & ASSERT - CONFIRM THE METADATA FILE CAN NO LONGER BE READ
	await assert.rejects(readFile(metadataPath, "utf8"));
});
