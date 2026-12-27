import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

test("fails only in GitHub Actions for noncanonical classes without rewriting files", async (t) => {
	const directory = await mkdtemp(path.join(tmpdir(), "tailwind-check-"));
	t.after(() => rm(directory, { recursive: true, force: true }));
	await mkdir(path.join(directory, "app/styles"), { recursive: true });
	await writeFile(path.join(directory, "app/styles/global.css"), [
		'@import "tailwindcss" source(none);',
		'@import "./print.css";',
		'@source "../../*.tsx";',
		'@source "../../index.html";',
	].join("\n"));
	await writeFile(path.join(directory, "app/styles/print.css"), ".item { @apply mt-[16px]; }");
	await writeFile(path.join(directory, "index.html"), '<div class="sm:gap-y-[12px]"></div>');
	const component = 'const label = "é";\r\n<div className={[\r\n  "gap-y-[9px] gap-y-2.25 print:gap-y-[0.675rem]",\r\n].join(" ")} />';
	const file = path.join(directory, "Card,Wide.tsx");
	await writeFile(file, component);
	const script = path.resolve("scripts/check-tailwind.mts");
	const output = path.join(directory, "output");
	const summary = path.join(directory, "summary");
	const runCI = () => spawnSync(process.execPath, [script], {
		cwd: directory,
		encoding: "utf8",
		env: { ...process.env, GITHUB_ACTIONS: "true", GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: summary },
	});

	const { status, stdout: annotations } = runCI();
	assert.equal(status, 1);
	assert.match(annotations, /::error file=Card%2CWide.tsx,line=3,col=4,.*`gap-y-\[9px\]`.*`gap-y-2\.25`/);
	assert.match(annotations, /::error file=index.html,line=1,col=13,.*`sm:gap-y-3`/);
	assert.match(annotations, /::error file=app\/styles\/print.css,line=1,col=16,.*`mt-4`/);
	assert.doesNotMatch(annotations, /::warning|print:gap-y/);
	assert.equal(await readFile(output, "utf8"), "summary=3 suggestions in 4 files\n");
	assert.match(await readFile(summary, "utf8"), /Card,Wide.tsx:3:4/);
	assert.equal(await readFile(file, "utf8"), component);

	await writeFile(path.join(directory, "app/styles/print.css"), ".item { @apply mt-4; }");
	await writeFile(path.join(directory, "index.html"), '<div class="sm:gap-y-3"></div>');
	const local = execFileSync(process.execPath, [script], {
		cwd: directory,
		encoding: "utf8",
		env: { ...process.env, GITHUB_ACTIONS: "false", GITHUB_OUTPUT: "", GITHUB_STEP_SUMMARY: "" },
	});
	assert.match(local, /^Card,Wide.tsx:3:4 .*gap-y-2\.25/);
	assert.match(local, /1 suggestion in 4 files/);
	assert.doesNotMatch(local, /::error|::warning/);

	await writeFile(file, component.replace("gap-y-[9px] ", ""));
	assert.equal(runCI().status, 0);
});
