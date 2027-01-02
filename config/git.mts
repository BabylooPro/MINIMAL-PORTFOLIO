import { existsSync } from "node:fs";

const gitPaths = ["/usr/bin/git", "/usr/local/bin/git", "/opt/homebrew/bin/git"];

export const gitExecutablePath = process.env.GIT_EXECUTABLE_PATH ??
	(process.platform === "win32" ? "git" : gitPaths.find((candidate) => existsSync(candidate)));
