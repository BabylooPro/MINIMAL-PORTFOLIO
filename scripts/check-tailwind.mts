import { appendFile, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Scanner } from "@tailwindcss/oxide";
import { __unstable__loadDesignSystem, compile } from "tailwindcss";

const base = path.resolve("app/styles");
const css = await readFile(path.join(base, "global.css"), "utf8");
const options = {
	base,
	async loadStylesheet(id: string, directory: string) {
		const specifier = id === "tailwindcss" ? "tailwindcss/index.css" : id;
		const file = id.startsWith(".") ? path.resolve(directory, id) : fileURLToPath(import.meta.resolve(specifier));
		return { path: file, base: path.dirname(file), content: await readFile(file, "utf8") };
	},
};
const design = await __unstable__loadDesignSystem(css, options);
const { sources } = await compile(css, options);
const scanner = new Scanner({ sources: [...sources, { base, pattern: "**/*.css", negated: false }] });

function escapeCommand(value: string) {
	return value.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
}

const suggestions: string[] = [];
for (const file of scanner.files.sort()) {
	const name = path.relative(process.cwd(), file).split(path.sep).join("/");
	const extension = path.extname(file).slice(1);
	const source = await readFile(file, "utf8");
	// Keep offsets intact while exposing the last utility in each @apply directive.
	const content = extension === "css" ? source.replaceAll(";", " ") : source;
	for (const { candidate, position } of scanner.getCandidatesWithPositions({ content, extension })) {
		const [canonical] = design.canonicalizeCandidates([candidate], { rem: 16 });
		if (canonical === candidate) continue;

		const before = source.slice(0, position);
		const line = before.split("\n").length;
		const column = position - before.lastIndexOf("\n");
		const message = `The class \`${candidate}\` can be written as \`${canonical}\`.`;
		const detail = `${name}:${line}:${column} ${message}`;
		suggestions.push(detail);
		if (process.env.GITHUB_ACTIONS === "true") {
			process.exitCode = 1;
			const location = escapeCommand(name).replaceAll(":", "%3A").replaceAll(",", "%2C");
			console.log(`::error file=${location},line=${line},col=${column},title=Tailwind CSS (suggestCanonicalClasses)::${escapeCommand(message)}`);
		} else {
			console.log(detail);
		}
	}
}

const summary = `${suggestions.length} ${suggestions.length === 1 ? "suggestion" : "suggestions"} in ${scanner.files.length} files`;
console.log(summary);
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `summary=${summary}\n`);
if (process.env.GITHUB_STEP_SUMMARY && suggestions.length) {
	const details = suggestions.map((detail) => `    ${detail.replaceAll(/[\r\n]/g, " ")}`).join("\n");
	await appendFile(process.env.GITHUB_STEP_SUMMARY, `### Tailwind CSS suggestions\n\n${details}\n`);
}
