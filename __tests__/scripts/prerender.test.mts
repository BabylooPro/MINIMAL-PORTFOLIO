import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";

import { getJpegDimensions } from "@/scripts/prerender/html.mts";
import { getSiteControllerScript } from "@/scripts/prerender/page-validation.mts";
import { getLocaleRedirectScript, getReactEntryScript, readSiteControllerAssets, removeReactAndUnusedModules } from "@/scripts/prerender/validation.mts";

test("keeps shared and lazy controller chunks once, including cycles", () => {
	const distDirectory = path.resolve("dist");
	const manifest = {
		controller: { file: "main.js", imports: ["shared"], dynamicImports: ["lazy"] },
		shared: { file: "shared.js", imports: ["controller"] },
		lazy: { file: "lazy.js", imports: ["shared"] },
		react: { file: "development.js" },
	};
	const assets = readSiteControllerAssets({ manifest, controllerSrc: "/main.js", siteControllerEntry: "controller", distDirectory });
	assert.deepEqual(assets, new Set(["main.js", "shared.js", "lazy.js"].map((file) => path.join(distDirectory, file))));
});

test("rejects missing, mismatched and out-of-directory controller assets", () => {
	const options = { controllerSrc: "/main.js", siteControllerEntry: "controller", distDirectory: path.resolve("dist") };
	const manifest = { controller: { file: "main.js", imports: ["dependency"] } };
	assert.throws(() => readSiteControllerAssets({ ...options, manifest: {} }), /does not contain/);
	assert.throws(() => readSiteControllerAssets({ ...options, manifest, controllerSrc: "//cdn.example/main.js" }), /invalid public path/);
	assert.throws(() => readSiteControllerAssets({ ...options, manifest, controllerSrc: "/old.js" }), /disagree/);
	assert.throws(() => readSiteControllerAssets({ ...options, manifest }), /import is missing/);
	assert.throws(() => readSiteControllerAssets({ ...options, manifest: { ...manifest, dependency: { file: "../other.js" } } }), /outside dist/);
});

test("rejects ambiguous or invalid scripts before pruning development modules", () => {
	const controller = '<script type="module" data-site-controller src="/app.js"></script>';
	const redirect = "<script data-locale-redirect></script>";
	assert.throws(() => getSiteControllerScript(controller.repeat(2)), /exactly one/);
	assert.throws(() => getSiteControllerScript(controller.replace('type="module"', "")), /module script/);
	assert.throws(() => getReactEntryScript(controller), /exactly one/);
	assert.throws(() => getReactEntryScript('<script type="module" data-react-entry></script>'), /src attribute/);
	assert.throws(() => getLocaleRedirectScript(redirect.repeat(2)), /exactly one/);
	assert.throws(() => getLocaleRedirectScript('<script src="/external.js" data-locale-redirect></script>'), /inline/);
	assert.throws(() => removeReactAndUnusedModules(controller), /not removed/);
	const development = '<script type="module" src="/dev.js" data-react-entry></script>';
	const preload = '<link rel="modulepreload" href="/dev.js">';
	assert.equal(removeReactAndUnusedModules(redirect + preload + development + controller), redirect + controller);
});

test("reads progressive JPEG dimensions and rejects truncated social images", () => {
	const image = Buffer.from("ffd8ffe000040000ffffc2000808027604b003ffd9", "hex");
	assert.deepEqual(getJpegDimensions(image), { width: 1200, height: 630 });
	for (const invalid of ["", "89504e47", "ffd80000", "ffd8ffe00001", "ffd8ffc00002", "ffd8ffd9", "ffd8ffda", "ffd8ffc000"]) {
		assert.throws(() => getJpegDimensions(Buffer.from(invalid, "hex")), /JPEG/);
	}
	assert.throws(() => getJpegDimensions(image.subarray(0, 14)), /valid JPEG/);
});
