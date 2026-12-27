import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createLogger, createServer } from "vite";
import config from "../../vite.config.ts";

test("forwards CLI flags and shuts down the type watcher when Vite exits", () => {
	const output = execFileSync(process.execPath, ["scripts/dev.mts", "--version"], { encoding: "utf8", timeout: 15_000 });
	assert.match(output, /TypeScript: watching for errors/);
	assert.match(output, /vite\/\d+/);
});

test("serves the development entry and logs document requests without production restrictions", async (t) => {
	const logger = createLogger("silent");
	const log = t.mock.method(logger, "info");
	const server = await createServer({
		...config,
		configFile: false,
		customLogger: logger,
		server: { ...config.server, host: "127.0.0.1", port: 0, watch: null, hmr: false },
		optimizeDeps: { noDiscovery: true, include: [] },
	});
	t.after(() => server.close());
	await server.listen();
	const origin = server.resolvedUrls?.local[0];
	assert.ok(origin);
	const response = await fetch(new URL("/fr/", origin), { headers: { accept: "text/html" } });
	assert.equal(response.status, 200);
	const html = await response.text();
	assert.match(html, /data-react-entry/);
	assert.match(html, /data-site-controller/);
	assert.match(html, /data-theme-bootstrap/);
	assert.doesNotMatch(html, /http-equiv="Content-Security-Policy"/);
	assert.ok(log.mock.calls.some(({ arguments: [message] }) => /^GET \/fr\/ 200 in \d+ms$/.test(message)));

	const template = await readFile("index.html", "utf8");
	await assert.rejects(server.transformIndexHtml("/", template.replace("data-site-controller", "")), /exactly one site controller/);
	await assert.rejects(server.transformIndexHtml("/", template.replace("<!--content-security-policy-->", "")), /Missing HTML marker/);
	await assert.rejects(server.transformIndexHtml("/", template.replace("<!--theme-bootstrap-->", "")), /Missing HTML marker/);
});
