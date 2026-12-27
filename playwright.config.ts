import { defineConfig } from "@playwright/test";

const preview = "pnpm preview --host 127.0.0.1 --port 4174";

export default defineConfig({
	testDir: "./__tests__/browser",
	timeout: 30_000,
	use: {
		baseURL: "http://127.0.0.1:4174",
		headless: true,
	},
	projects: [
		{
			name: "chromium",
			use: { browserName: "chromium" },
		},
		{
			name: "webkit-proof-work",
			grep: /Proof Work|tooltips|pointer capabilities|reading highlights/,
			use: { browserName: "webkit" },
		},
	],
	webServer: {
		command: process.env.BROWSER_COVERAGE === "1" ? preview : `pnpm build:static && ${preview}`,
		url: "http://127.0.0.1:4174",
		reuseExistingServer: false,
	},
});
