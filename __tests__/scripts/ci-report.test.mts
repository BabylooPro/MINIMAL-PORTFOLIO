import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

test("summarizes test failures and the largest page in the CI report", async (t) => {
	const directory = await mkdtemp(path.join(tmpdir(), "ci-report-"));
	t.after(() => rm(directory, { recursive: true, force: true }));
	const steps = { unit: { outcome: "success" }, browser: { outcome: "failure" }, budget: { outcome: "failure" } };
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
	const output = execFileSync(process.execPath, ["scripts/ci-report.mts"], {
		encoding: "utf8",
		env: { ...process.env, RUNNER_TEMP: directory, STEPS: JSON.stringify(steps) },
	});

	assert.ok(output.includes("2 passed, 0 failed, 1 skipped, 1 todo"));
	assert.ok(output.includes("3 passed, 1 failed, 0 skipped, 1 flaky"));
	assert.ok(output.includes(String.raw`[chromium] header \| mobile`));
	assert.ok(output.includes("2/3 checks passed"));
	assert.ok(output.includes("/en/ measured 120, budget 100"));
	assert.ok(output.includes("| CSS | 80 B | 100 B | 20 B |"));
	assert.ok(!output.includes("/fr/"));
});
