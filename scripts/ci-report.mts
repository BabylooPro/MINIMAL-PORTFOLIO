import { createWriteStream, readFileSync } from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import type { EventData } from "node:test";
import { lcov, type TestEvent } from "node:test/reporters";

import type { JSONReport, JSONReportSuite } from "@playwright/test/reporter";
import type { validatePerformanceBudget } from "@/scripts/production-budget/validate.mts";

type Budget = ReturnType<typeof validatePerformanceBudget>;
type UnitReport = EventData.TestSummary["counts"] & { failures: string[] };

export default async function* unitReporter(events: AsyncIterable<TestEvent>) {
	const failures: string[] = [];
	for await (const event of events) {
		const { type, data } = event;
		if (type === "test:coverage") {
			const output = path.join(data.summary.workingDirectory, ".cache/coverage/node.info");
			await pipeline([event], new lcov(), createWriteStream(output));
		}
		if (type === "test:fail" && !data.todo) failures.push(data.name);
		if (type === "test:summary" && !data.file) yield JSON.stringify({ ...data.counts, failures });
	}
}

function testCounts(passed: number, failed: number, skipped: number, extra: Record<string, number>) {
	const counts = [`${passed} passed`, `${failed} failed`, `${skipped} skipped`];
	for (const [label, count] of Object.entries(extra)) {
		if (count) counts.push(`${count} ${label}`);
	}
	return counts.join(", ");
}

function browserFailures(suites: JSONReportSuite[]): string[] {
	return suites.flatMap((suite) => [
		...suite.specs.flatMap((spec) => spec.tests
			.filter((test) => test.status === "unexpected")
			.map((test) => `[${test.projectName}] ${spec.title}`)),
		...browserFailures(suite.suites ?? []),
	]);
}

const escapedTableSeparator = String.raw`\|`;

function inlineCode(text: string) {
	return `\`${text.replaceAll(/[\r\n`]/g, " ").replaceAll("|", escapedTableSeparator).slice(0, 240)}\``;
}

function budgetTable({ checks }: Budget) {
	const metrics = new Set([
		"site-controller-gzip",
		"root-executable-javascript-gzip",
		"localized-executable-javascript-gzip",
		"css-gzip",
		"preview-total",
	]);

	const largestPage = checks.filter((check) => check.id.startsWith("html-")).sort((a, b) => b.current - a.current)[0];
	const lines = ["| Metric | Measured | Limit | Remaining |", "| --- | ---: | ---: | ---: |"];

	for (const check of checks) {
		if (check !== largestPage && !metrics.has(check.id)) continue;
		const label = check === largestPage ? `Largest HTML gzip (${inlineCode(check.label)})` : check.label;
		const { current, maximum } = check;
		if (typeof current !== "number") continue;
		lines.push(`| ${label} | ${current} B | ${maximum} B | ${maximum - current} B |`);
	}
	return lines;
}

function renderReport(directory: string, steps: Record<string, { outcome: string; outputs?: Record<string, string> }>) {
	const lines = ["| Check | Status | Results |", "| --- | --- | --- |"];
	const failures: string[] = [];

	function readReport<T>(id: string): T | undefined {
		const outcome = steps[id]?.outcome;
		if (outcome !== "success" && outcome !== "failure") return;
		try {
			return JSON.parse(readFileSync(path.join(directory, `${id}.json`), "utf8"));
		} catch {
			console.warn(`Unable to read ${id}.json`);
			return undefined;
		}
	}

	function row(id: string, label: string, details?: string) {
		const status = steps[id]?.outcome ?? "skipped";
		const result = details ?? (status === "failure" ? "See logs" : "");
		lines.push(`| ${label} | ${status} | ${result} |`);
	}

	const unit = readReport<UnitReport>("unit");
	const browser = readReport<JSONReport>("browser");
	const budget = readReport<Budget>("budget");
	const stats = browser?.stats;

	row("types", "TypeScript");
	row("biome", "Biome");
	row("tailwind", "Tailwind CSS", steps.tailwind?.outputs?.summary);
	row("unit", "Unit tests (Node.js)", unit && testCounts(unit.passed, unit.failed, unit.skipped, { cancelled: unit.cancelled, todo: unit.todo }));
	row("build", "Static build");
	row("browser", "Browser integration (Playwright)", stats && testCounts(stats.expected, stats.unexpected, stats.skipped, { flaky: stats.flaky }));

	if (unit) failures.push(...unit.failures);
	if (browser) failures.push(...browserFailures(browser.suites));

	let budgetResults: string | undefined;
	if (budget) {
		const { checks, failedChecks, integrityFailures } = budget;
		budgetResults = `${checks.length - failedChecks.length}/${checks.length} checks passed`;
		if (integrityFailures.length) budgetResults += ", incomplete production output";
		failures.push(...integrityFailures);
		for (const check of failedChecks) {
			failures.push(`${check.label} measured ${check.current ?? "unavailable"}, budget ${check.maximum}`);
		}
	}
	row("budget", "Performance budget", budgetResults);

	if (failures.length) {
		lines.push("", "### Failures", "");
		for (const failure of failures.slice(0, 10)) lines.push(`- ${inlineCode(failure)}`);
		if (failures.length > 10) lines.push(`- See the logs for ${failures.length - 10} more failures.`);
	}

	if (budget) lines.push("", ...budgetTable(budget));
	return lines.join("\n");
}

if (import.meta.main) {
	const { RUNNER_TEMP, STEPS } = process.env;
	if (!RUNNER_TEMP || !STEPS) throw new Error("RUNNER_TEMP and STEPS are required to summarize verification.");
	console.log(renderReport(RUNNER_TEMP, JSON.parse(STEPS)));
}
