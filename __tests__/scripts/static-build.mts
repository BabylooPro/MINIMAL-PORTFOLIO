import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import "monocart-coverage-reports/register";
import { build } from "vite";

import { rootUrl } from "@/config/site.mts";
import {
	escapeHtml, getAttribute, getLinkElements, getMetaElements,
	getMetaPropertyElements, getScriptElements, isJsonLdScript,
} from "@/scripts/prerender/html.mts";
import { getSiteControllerScript, validatePageHtml } from "@/scripts/prerender/page-validation.mts";
import { getStaticOutputPath, staticRoutes } from "@/scripts/prerender/routes.mts";
import { getLanguageSwitcherLinks, renderMetadata } from "@/scripts/prerender/seo.mts";
import { experienceYears, specialization } from "@/src/features/landing/data/portfolio/shared/portfolio-details.ts";
import { defaultLocale, localeConfigs } from "@/src/lib/i18n/config.ts";
import { getDictionary } from "@/src/lib/i18n/dictionaries.ts";
import { mediaOrigin } from "@/src/lib/media-origin.ts";
import config from "../../vite.config.ts";

const { renderPage, siteName } = await import(new URL("../../dist/server/entry.js", import.meta.url).href);
const utilities: [string, string][] = JSON.parse(await readFile("dist/.vite/utilities.json", "utf8"));
await import("@/scripts/prerender.mts");

const homepage = await readFile("dist/index.html", "utf8");

function assertMetadata(tags: string[], expected: string, file: string) {
	assert.deepEqual(tags.map((tag) => getAttribute(tag, "content")), [escapeHtml(expected)], file);
}

function assertSharing(html: string, title: string, description: string, file: string) {
	assertMetadata(getMetaPropertyElements(html, "og:title"), title, file);
	assertMetadata(getMetaElements(html, "twitter:title"), title, file);
	assertMetadata(getMetaPropertyElements(html, "og:description"), description, file);
	assertMetadata(getMetaElements(html, "twitter:description"), description, file);
}

// TEST FOR SEARCH, SHARING AND STRUCTURED DATA FOR EVERY ROUTE
test("synchronizes search, sharing and structured data in each static document", async () => {
	// ARRANGE - LOCATE EACH GENERATED DOCUMENT BY ITS ROUTE
	for (const route of staticRoutes) {
		const file = getStaticOutputPath(route);

		// ACT - READ THE RENDERED HTML
		const html = await readFile(`dist/${file}`, "utf8");

		// ARRANGE - DERIVE THE EXPECTED LOCALIZED TITLE AND DESCRIPTION
		const locale = route.kind === "root" ? defaultLocale : route.locale;
		const { messages, portfolio } = getDictionary(locale);
		const { name, meta, location } = portfolio;
		let secondary: { title: string; description: string } | undefined;
		if (route.kind === "legal") secondary = messages.legalPages[route.page];
		if (route.kind === "not-found") secondary = messages.notFound;

		const title = secondary ? `${secondary.title} | ${name}` : meta.title;
		const description = secondary?.description ?? meta.description;

		// ASSERT - VERIFY DOCUMENT AND SITE METADATA
		assert.deepEqual(html.match(/<title\b[^>]*>.*?<\/title>/gs), [`<title>${escapeHtml(title)}</title>`], file);
		assertMetadata(getMetaElements(html, "description"), description, file);
		assertMetadata(getMetaPropertyElements(html, "og:site_name"), name, file);

		// ACT - RENDER THE ROUTE FOR ITS CANONICAL URL AND SOCIAL IMAGE
		const { socialImage, canonical } = renderPage(route);

		// ASSERT - COMPARE BOTH SOCIAL IMAGE TAGS
		assertMetadata(getMetaPropertyElements(html, "og:image"), socialImage.url, file);
		assertMetadata(getMetaElements(html, "twitter:image"), socialImage.url, file);

		// ACT - EXTRACT STRUCTURED DATA SCRIPTS
		const scripts = getScriptElements(html).filter(isJsonLdScript);

		// ASSERT - REQUIRE A SINGLE JSON-LD DOCUMENT
		assert.equal(scripts.length, 1, file);

		// ACT - PARSE THE STRUCTURED DATA
		const data = JSON.parse(scripts[0].slice(scripts[0].indexOf(">") + 1, scripts[0].lastIndexOf("</script>")));

		// ASSERT - MATCH ITS METADATA TO THE PAGE AND LOCALE
		assert.equal(data.name, title, file);
		assert.equal(data.description, description, file);
		assert.equal(data.url, canonical, file);
		assert.equal(data.inLanguage, localeConfigs[locale].htmlLang, file);

		if (secondary) {
			// ASSERT - CHECK SECONDARY PAGES WITHOUT A PERSON ENTITY
			assertSharing(html, title, description, file);
			assert.equal(data["@type"], "WebPage", file);
			assert.equal(data.mainEntity, undefined, file);
			continue;
		}

		// ASSERT - VERIFY PROFILE SHARING TEXT, DATES AND LOCATION
		const summary = portfolio.summary.split(/\s+/).filter(Boolean).join(" ");
		assertSharing(html, meta.socialTitle, summary, file);

		const prefix = `${name} - `;
		assert.ok(meta.socialTitle.startsWith(prefix) && meta.socialTitle.includes("FullStack"), file);
		assert.ok(portfolio.roleAliases.endsWith(meta.socialTitle.slice(prefix.length)), file);
		assert.ok(title.startsWith(`${meta.socialTitle} `) && title.endsWith(location.country), file);

		for (const fact of [specialization, location.canton, location.country, String(experienceYears)])
			assert.ok(description.includes(fact), file);

		assert.ok(summary.includes(String(experienceYears)), file);
		assert.equal(data["@type"], "ProfilePage", file);
		assert.equal(data.primaryImageOfPage.url, socialImage.url, file);

		// ASSERT - MATCH THE PERSON, LINKS AND ADDRESS TO THE PORTFOLIO
		const person = data.mainEntity;
		assert.equal(person["@type"], "Person", file);
		assert.equal(person["@id"], `${rootUrl}#max-remy`, file);
		assert.equal(person.url, canonical, file);
		assert.equal(person.name, name, file);
		assert.equal(person.jobTitle, portfolio.jobTitle, file);
		assert.ok(!person.jobTitle.includes(portfolio.sport), file);
		assert.deepEqual(person.sameAs, portfolio.links.map(({ href }) => href).filter((url) => url.startsWith("https://")), file);
		assert.deepEqual(person.address, {
			"@type": "PostalAddress", addressLocality: location.city, addressRegion: location.canton, addressCountry: location.countryCode,
		}, file);
	}
});

// TEST FOR SINGLE ESCAPING OF SOCIAL METADATA
test("escapes social titles and descriptions exactly once", () => {
	// ARRANGE - INCLUDE QUOTES, SPECIAL CHARACTERS AND AN EXISTING ENTITY
	const page = renderPage({ kind: "root" });
	const socialTitle = 'Développeur "web" & <mobile>';
	const socialDescription = "Café &amp; thé > eau";

	// ACT - RENDER THE SOCIAL TAGS
	const html = renderMetadata({ ...page, socialTitle, socialDescription }, siteName);

	// ASSERT - CHECK BOTH TAG VALUES AND THEIR EXACT HTML ESCAPING
	assertSharing(html, socialTitle, socialDescription, "index.html");
	assert.ok(html.includes("Développeur &quot;web&quot; &amp; &lt;mobile&gt;"));
	assert.ok(html.includes("Café &amp;amp; thé &gt; eau"));
});

// TEST FOR COVERAGE AND PRODUCTION ASSET PARITY
test("maps browser coverage to the same controller and compact CSS classes as production", async () => {
	// ACT - BUILD THE BROWSER COVERAGE ASSETS
	await build({ ...config, configFile: false, build: { ...config.build, sourcemap: "hidden", outDir: ".cache/client" } });

	// ASSERT - COMPARE THE CONTROLLER BYTES WITH PRODUCTION
	const { src } = getSiteControllerScript(homepage);
	const covered = await readFile(`.cache/client${src}`);
	assert.deepEqual(covered, await readFile(`dist${src}`));

	// ACT - COLLECT CSS SELECTORS, HTML CLASSES AND UTILITY ALIASES
	const cssPath = getAttribute(getLinkElements(homepage, "stylesheet")[0], "href");
	const css = await readFile(`dist${cssPath}`, "utf8");
	const selectors = new Set(css.match(/\.[\w-]+/g));
	const classes = new Set([...homepage.matchAll(/ class="([^"]+)"/g)].flatMap(([, value = ""]) => value.split(" ")));
	const aliases = utilities.map(([, short]) => short);

	// ASSERT - VERIFY UNIQUE ALIASES AND MATCHING COMPACT SELECTORS
	assert.equal(new Set(aliases).size, utilities.length);
	assert.ok(aliases.some((short) => classes.has(short)));

	for (const [original, short] of utilities) {
		assert.ok(!classes.has(original), original);
		if (classes.has(short)) assert.ok(selectors.has(`.${short}`), short);
	}
});

// TEST FOR CONTENT POLICY HASHES FOR INLINE SCRIPTS
test("authorizes the exact inline scripts in the served content policy", async () => {
	// ARRANGE - READ THE DEPLOYED HEADERS
	const headers = await readFile("dist/_headers", "utf8");

	// ACT - COLLECT THE INLINE SCRIPTS
	const scripts = getScriptElements(homepage).filter((script) => !getAttribute(script, "src") && !getAttribute(script, "type"));

	// ASSERT - EXPECT ONLY THE TWO BOOTSTRAP SCRIPTS
	assert.equal(scripts.length, 2);

	for (const script of scripts) {
		// ACT - HASH THE EXACT INLINE SOURCE
		const source = script.slice(script.indexOf(">") + 1, script.lastIndexOf("</script>"));
		const hash = createHash("sha256").update(source).digest("base64");

		// ASSERT - REQUIRE ITS HASH IN THE POLICY
		assert.ok(headers.includes(`'sha256-${hash}'`));
	}
});

// TEST FOR INVALID LOCALIZED MARKUP
test("rejects broken metadata, scripts and navigation on a localized page", async () => {
	// ARRANGE - PREPARE THE FRENCH OUTPUT AND VALIDATION INPUTS
	const route = { kind: "locale", locale: "fr" };
	const indexHtml = await readFile("dist/fr/index.html", "utf8");

	const options = {
		route, indexHtml,
		page: renderPage(route),
		siteName,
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

	// ACT & ASSERT - ACCEPT THE UNCHANGED DOCUMENT
	validatePageHtml(options);

	// ARRANGE - DEFINE INVALID METADATA, SCRIPTS AND NAVIGATION VARIANTS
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
		["<title>", "<title>extra</title><title>", /incorrect document title/],
		['property="og:title"', 'property="og:description"', /og:title/],
		['name="twitter:description"', 'name="twitter:title"', /Twitter title/],
		['"name":', '"mismatch":', /inconsistent JSON-LD/],
		['name="theme-color"', 'name="invalid"', /theme-color meta tag/],
		['hreflang="x-default"', 'hreflang="en"', /missing hreflang/],
		['type="application/ld+json">', 'type="application/ld+json">!', /invalid JSON-LD/],
		['"ProfilePage"', '"WebPage"', /incomplete profile JSON-LD/],
		['href="/de/"', 'href="/missing/"', /language selector/],
	];

	// ACT & ASSERT - REJECT EACH MUTATION FOR ITS EXPECTED REASON
	for (const [original, replacement, reason] of cases)
		assert.throws(() => validatePageHtml({ ...options, indexHtml: indexHtml.replace(original, replacement) }), reason);
});

// TEST FOR OFFLINE DEPLOYMENT CHECKS
test("checks deployment headers, asset caching, ranged video and localized 404 pages offline", async (t) => {
	// ARRANGE - SIMULATE DEPLOYED PAGES, HEADERS, ASSETS AND VIDEO RANGES
	const site = "https://portfolio.example";
	t.mock.property(process, "argv", [...process.argv.slice(0, 2), site]);

	const rules = (await readFile("dist/_headers", "utf8")).split(/\r?\n\r?\n/);

	function headersFor(pattern: string) {
		const rule = rules.find((block) => block.split(/\r?\n/)[0] === pattern);
		assert.ok(rule, pattern);

		const headers = new Headers();

		for (const [, name, value] of rule.matchAll(/^ {2}([\w-]+): (.+)$/gm))
			if (name && value) headers.set(name, value);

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
		if (url.pathname.startsWith("/assets/"))
			return new Response(await readFile(`dist${url.pathname}`, "utf8"), { headers: headersFor("/assets/*") });

		const path = url.pathname.replace(/missing-cloudflare-check$/, "404.html");

		return new Response(await readFile(`dist${path}`, "utf8"), { status: 404 });
	});

	// ACT - RUN THE DEPLOYMENT VERIFIER
	await import(new URL("../../scripts/verify-cloudflare-deployment.mts", import.meta.url).href);

	// ASSERT - CHECK LOCALIZED ERROR PAGES AND THE CONTROLLER REQUEST
	for (const prefix of ["", "/en", "/fr", "/de"]) assert.ok(checked.has(`${prefix}/missing-cloudflare-check`));

	assert.ok(checked.has(getSiteControllerScript(homepage).src));
});
