import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import test from "node:test";

import unitReporter from "@/scripts/ci-report.mts";

// TEST FOR SEPARATE COVERAGE AND UNIT TEST REPORTS
test("writes LCOV without mixing coverage into the unit test summary", async (t) => {
	// ARRANGE - PREPARE COVERAGE EVENTS AND A FAILED TEST IN A TEMPORARY PROJECT
	const directory = await mkdtemp(path.join(tmpdir(), "ci-coverage-"));
	t.after(() => rm(directory, { recursive: true, force: true }));
	await mkdir(path.join(directory, ".cache/coverage"), { recursive: true });

	const file = {
		path: path.join(directory, "sample.ts"),
		functions: [], totalFunctionCount: 0, coveredFunctionCount: 0,
		branches: [], totalBranchCount: 0, coveredBranchCount: 0,
		lines: [{ line: 1, count: 1 }, { line: 2, count: 0 }], totalLineCount: 2, coveredLineCount: 1,
	};

	const events = Readable.from([
		{ type: "test:fail", data: { name: "missing route" } },
		{ type: "test:coverage", data: { summary: { workingDirectory: directory, files: [file] } } },
		{ type: "test:summary", data: { counts: { failed: 1 } } },
	]);

	const output: unknown[] = [];

	// ACT - COLLECT THE UNIT REPORTER OUTPUT
	for await (const line of unitReporter(events)) output.push(JSON.parse(line));

	// ASSERT - KEEP ONLY THE TEST FAILURE IN THE SUMMARY
	assert.deepEqual(output, [{ failed: 1, failures: ["missing route"] }]);

	// ASSERT - VERIFY FILE AND LINE COVERAGE IN THE LCOV OUTPUT
	const coverage = await readFile(path.join(directory, ".cache/coverage/node.info"), "utf8");
	assert.ok(coverage.includes("SF:sample.ts"));
	assert.ok(coverage.includes("DA:1,1\nDA:2,0"));
});

// TEST FOR CI FAILURE SUMMARIES AND PAGE SIZE BUDGETS
test("summarizes test failures and the largest page in the CI report", async (t) => {
	// ARRANGE - WRITE STEP OUTCOMES, TEST REPORTS AND BUDGET MEASUREMENTS
	const directory = await mkdtemp(path.join(tmpdir(), "ci-report-"));
	t.after(() => rm(directory, { recursive: true, force: true }));

	const steps = {
		tailwind: { outcome: "failure", outputs: { summary: "2 suggestions" } },
		unit: { outcome: "success" }, browser: { outcome: "failure" }, budget: { outcome: "failure" },
	};

	const reports = {
		unit: { passed: 2, failed: 0, skipped: 1, todo: 1, failures: [] },
		browser: {
			stats: { expected: 3, unexpected: 1, skipped: 0, flaky: 1 },
			suites: [{ specs: [{ title: "header | mobile", tests: [{ projectName: "chromium", status: "unexpected" }] }] }],
		},
		budget: {
			checks: [
				{ id: "html-en", label: "/en/", current: 120, maximum: 100 },
				{ id: "html-fr", label: "/fr/", current: 90, maximum: 100 },
				{ id: "css-gzip", label: "CSS", current: 80, maximum: 100 },
			],
			failedChecks: [{ label: "/en/", current: 120, maximum: 100 }],
			integrityFailures: [],
		},
	};

	await Promise.all(Object.entries(reports).map(([name, report]) => writeFile(path.join(directory, `${name}.json`), JSON.stringify(report))));

	// ACT - RENDER THE CI SUMMARY
	const output = execFileSync(process.execPath, ["scripts/ci-report.mts"], {
		encoding: "utf8",
		env: { ...process.env, RUNNER_TEMP: directory, STEPS: JSON.stringify(steps) },
	});

	// ASSERT - CHECK COUNTS, ESCAPED FAILURES AND THE LARGEST PAGE
	assert.ok(output.includes("| Tailwind CSS | failure | 2 suggestions |"));
	assert.ok(output.includes("2 passed, 0 failed, 1 skipped, 1 todo"));
	assert.ok(output.includes("3 passed, 1 failed, 0 skipped, 1 flaky"));
	assert.ok(output.includes(String.raw`[chromium] header \| mobile`));
	assert.ok(output.includes("2/3 checks passed"));
	assert.ok(output.includes("/en/ measured 120, budget 100"));
	assert.ok(output.includes("| CSS | 80 B | 100 B | 20 B |"));
	assert.ok(!output.includes("/fr/"));
});
