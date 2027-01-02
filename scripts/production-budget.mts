import { writeFile } from "node:fs/promises";
import path from "node:path";

import { performanceBudget } from "@/config/performance-budget.mts";
import { defaultOutputDirectory, measureProductionOutput, projectDirectory } from "@/scripts/production-budget/measure.mts";
import { renderMarkdownReport, renderTerminalReport, writeMarkdownReport } from "@/scripts/production-budget/report.mts";
import { validatePerformanceBudget } from "@/scripts/production-budget/validate.mts";

const args = process.argv.slice(2);
const writeReport = args.includes("--write-report");

const unsupportedArguments = args.filter((argument) => argument !== "--write-report");
if (unsupportedArguments.length > 0) throw new Error(`Unsupported production budget arguments: ${unsupportedArguments.join(", ")}`);

const measurement = await measureProductionOutput({ outputDirectory: defaultOutputDirectory });
const validation = validatePerformanceBudget(measurement, performanceBudget);

process.stdout.write(renderTerminalReport(measurement, validation));

if (process.env.PERFORMANCE_BUDGET_OUTPUT_FILE) await writeFile(process.env.PERFORMANCE_BUDGET_OUTPUT_FILE, JSON.stringify(validation));

if (writeReport && !validation.isComplete) process.stderr.write("PERFORMANCE.md was not written because dist/ is incomplete.\n");
else if (writeReport) {
	const reportPath = await writeMarkdownReport({
		reportPath: path.join(projectDirectory, "reports", "PERFORMANCE.md"),
		content: renderMarkdownReport(measurement, validation),
	});

	process.stdout.write(`Wrote ${reportPath}.\n`);
}

if (!validation.passed) process.exitCode = 1;
