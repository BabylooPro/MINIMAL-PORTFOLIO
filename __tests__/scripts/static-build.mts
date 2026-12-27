import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import "monocart-coverage-reports/register";
import { build } from "vite";

import { rootUrl } from "@/config/site.mts";
import { getAttribute, getLinkElements, getScriptElements } from "@/scripts/prerender/html.mts";
import { getSiteControllerScript, validatePageHtml } from "@/scripts/prerender/page-validation.mts";
import { getLanguageSwitcherLinks } from "@/scripts/prerender/seo.mts";
import { localeConfigs } from "@/src/lib/i18n/config.ts";
import { mediaOrigin } from "@/src/lib/media-origin.ts";
import config from "../../vite.config.ts";

const { renderPage } = await import(new URL("../../dist/server/entry.js", import.meta.url).href);
const utilities: [string, string][] = JSON.parse(await readFile("dist/.vite/utilities.json", "utf8"));
await import("@/scripts/prerender.mts");
const homepage = await readFile("dist/index.html", "utf8");

test("maps browser coverage to the same controller and compact CSS classes as production", async () => {
	await build({ ...config, configFile: false, build: { ...config.build, sourcemap: "hidden", outDir: ".cache/client" } });
	const { src } = getSiteControllerScript(homepage);
	const covered = await readFile(`.cache/client${src}`);
	assert.deepEqual(covered, await readFile(`dist${src}`));
	const cssPath = getAttribute(getLinkElements(homepage, "stylesheet")[0], "href");
	const css = await readFile(`dist${cssPath}`, "utf8");
	const selectors = new Set(css.match(/\.[\w-]+/g));
	const classes = new Set([...homepage.matchAll(/ class="([^"]+)"/g)].flatMap(([, value = ""]) => value.split(" ")));
	const aliases = utilities.map(([, short]) => short);
	assert.equal(new Set(aliases).size, utilities.length);
	assert.ok(aliases.some((short) => classes.has(short)));
	for (const [original, short] of utilities) {
		assert.ok(!classes.has(original), original);
		if (classes.has(short)) assert.ok(selectors.has(`.${short}`), short);
	}
});

test("authorizes the exact inline scripts in the served content policy", async () => {
	const headers = await readFile("dist/_headers", "utf8");
	const scripts = getScriptElements(homepage).filter((script) => !getAttribute(script, "src") && !getAttribute(script, "type"));
	assert.equal(scripts.length, 2);
	for (const script of scripts) {
		const source = script.slice(script.indexOf(">") + 1, script.lastIndexOf("</script>"));
		const hash = createHash("sha256").update(source).digest("base64");
		assert.ok(headers.includes(`'sha256-${hash}'`));
	}
});

test("rejects broken metadata, scripts and navigation on a localized page", async () => {
	const route = { kind: "locale", locale: "fr" };
	const indexHtml = await readFile("dist/fr/index.html", "utf8");
	const options = {
		route, indexHtml,
		page: renderPage(route),
		siteName: "Max Remy",
		siteControllerSrc: getSiteControllerScript(indexHtml).src,
		pageAlternateLinks: [
			...Object.values(localeConfigs).map(({ absoluteUrl, intlLocale }) => ({ hreflang: intlLocale, href: absoluteUrl })),
			{ hreflang: "x-default", href: rootUrl },
		],
		languageSwitcherLinks: getLanguageSwitcherLinks(route),
		alternateLinksMarker: "<!--alternate-links-->",
		pageMetadataMarker: "<!--page-metadata-->",
		structuredDataMarker: "<!--structured-data-->",
	};
	validatePageHtml(options);
	const cases: [string, string, RegExp][] = [
		["default-src 'self'", "default-src *", /invalid Content Security Policy/],
		["<main", "<section", /main element/],
		["<main", '<main style="color:red"', /inline styles/],
		["</head>", '<link rel="modulepreload" href="/dev.js"></head>', /module preload/],
		["</head>", "<script>unexpected()</script></head>", /unexpected executable script/],
		["data-theme-bootstrap", 'data-theme-bootstrap src="/theme.js"', /inline theme bootstrap/],
		['lang="fr"', 'lang="en"', /document language/],
		['rel="canonical"', 'rel="alternate"', /canonical URL/],
		['name="description"', 'name="summary"', /description metadata/],
		['name="theme-color"', 'name="invalid"', /theme-color meta tag/],
		['hreflang="x-default"', 'hreflang="en"', /missing hreflang/],
		['type="application/ld+json">', 'type="application/ld+json">!', /invalid JSON-LD/],
		['"ProfilePage"', '"WebPage"', /incomplete profile JSON-LD/],
		['href="/de/"', 'href="/missing/"', /language selector/],
	];
	for (const [original, replacement, reason] of cases) {
		assert.throws(() => validatePageHtml({ ...options, indexHtml: indexHtml.replace(original, replacement) }), reason);
	}
});

test("checks deployment headers, asset caching, ranged video and localized 404 pages offline", async (t) => {
	const site = "https://portfolio.example";
	t.mock.property(process, "argv", [...process.argv.slice(0, 2), site]);
	const rules = (await readFile("dist/_headers", "utf8")).split(/\r?\n\r?\n/);
	function headersFor(pattern: string) {
		const rule = rules.find((block) => block.split(/\r?\n/)[0] === pattern);
		assert.ok(rule, pattern);
		const headers = new Headers();
		for (const [, name, value] of rule.matchAll(/^ {2}([\w-]+): (.+)$/gm)) {
			if (name && value) headers.set(name, value);
		}
		return headers;
	}
	const checked = new Set<string>();
	t.mock.method(globalThis, "fetch", async (url: URL, init: RequestInit) => {
		assert.equal(init.redirect, "manual");
		checked.add(url.pathname);
		if (url.origin === mediaOrigin) {
			assert.deepEqual(init.headers, { Range: "bytes=0-1" });
			return new Response(null, { status: 206, headers: { "content-range": "bytes 0-1/100" } });
		}
		assert.equal(url.origin, site);
		if (url.pathname === "/") return new Response(homepage, { headers: headersFor("/*") });
		if (url.pathname.startsWith("/assets/")) return new Response(await readFile(`dist${url.pathname}`, "utf8"), { headers: headersFor("/assets/*") });
		const path = url.pathname.replace(/missing-cloudflare-check$/, "404.html");
		return new Response(await readFile(`dist${path}`, "utf8"), { status: 404 });
	});
	await import(new URL("../../scripts/verify-cloudflare-deployment.mts", import.meta.url).href);
	for (const prefix of ["", "/en", "/fr", "/de"]) assert.ok(checked.has(`${prefix}/missing-cloudflare-check`));
	assert.ok(checked.has(getSiteControllerScript(homepage).src));
});
