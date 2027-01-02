import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createLogger, createServer } from "vite";
import config from "../../vite.config.ts";

// TEST FOR CLI FLAG FORWARDING AND WATCHER SHUTDOWN
test("forwards CLI flags and shuts down the type watcher when Vite exits", () => {
	// ACT - RUN THE DEVELOPMENT COMMAND WITH THE VERSION FLAG
	const output = execFileSync(process.execPath, ["scripts/dev.mts", "--version"], { encoding: "utf8", timeout: 15_000 });

	// ASSERT - CHECK THE WATCHER MESSAGE AND VITE VERSION
	assert.match(output, /TypeScript: watching for errors/);
	assert.match(output, /vite\/\d+/);
});

// TEST FOR DEVELOPMENT HTML, REQUEST LOGGING AND REQUIRED MARKERS
test("serves the development entry and logs document requests without production restrictions", async (t) => {
	// ARRANGE - CREATE A VITE SERVER WITH A CAPTURED LOGGER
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

	// ACT - START THE SERVER AND READ ITS ADDRESS
	await server.listen();

	const origin = server.resolvedUrls?.local[0];

	// ASSERT - REQUIRE A LOCAL SERVER URL
	assert.ok(origin);

	// ACT - REQUEST THE FRENCH PAGE AS HTML
	const response = await fetch(new URL("/fr/", origin), { headers: { accept: "text/html" } });

	// ASSERT - VERIFY THE STATUS, DEVELOPMENT SCRIPTS, POLICY AND REQUEST LOG
	assert.equal(response.status, 200);

	const html = await response.text();
	assert.match(html, /data-react-entry/);
	assert.match(html, /data-site-controller/);
	assert.match(html, /data-theme-bootstrap/);
	assert.doesNotMatch(html, /http-equiv="Content-Security-Policy"/);
	assert.ok(log.mock.calls.some(({ arguments: [message] }) => /^GET \/fr\/ 200 in \d+ms$/.test(message)));

	// ARRANGE - READ THE HTML TEMPLATE
	const template = await readFile("index.html", "utf8");

	// ACT & ASSERT - REJECT MISSING CONTROLLER, POLICY AND THEME MARKERS
	await assert.rejects(server.transformIndexHtml("/", template.replace("data-site-controller", "")), /exactly one site controller/);
	await assert.rejects(server.transformIndexHtml("/", template.replace("<!--content-security-policy-->", "")), /Missing HTML marker/);
	await assert.rejects(server.transformIndexHtml("/", template.replace("<!--theme-bootstrap-->", "")), /Missing HTML marker/);
});
