import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { validateConfiguration, validateSnapshot } from "@/scripts/refresh/side-projects/validation.mts";
import { createGeneratedSideProject, refreshSideProjects } from "@/scripts/refresh/side-projects.mts";
import { configuration, rejectOnAbort, repository, response, snapshot, withFixture } from "./fixtures.mts";

function refresh(projectDirectory: string, fetchImpl, warnings: string[] = []) {
	return refreshSideProjects({ projectDirectory, fetchImpl, logger: { ...console, warn: (message: string) => warnings.push(message) }, timeoutMs: 5 });
}

// TEST FOR INVALID PROJECT SELECTIONS BEFORE A FETCH
test("rejects empty, invalid and duplicate project selections before fetching", () => {
	// ACT & ASSERT - REJECT EMPTY, MALFORMED AND DUPLICATE REPOSITORY LISTS
	assert.throws(() => validateConfiguration(null), /invalid shape/);
	assert.throws(() => validateConfiguration({ repositories: [] }), /select between/);
	assert.throws(() => validateConfiguration({ repositories: [{ githubUser: "bad owner", name: "test" }] }), /index 0/);
	assert.throws(() => validateConfiguration({ repositories: [
		...configuration.repositories, { githubUser: "Example-User", name: "PROJECT-ONE" },
	] }), /duplicate repository/);
});

// TEST FOR INVALID SNAPSHOTS AND REPOSITORY METADATA
test("rejects ambiguous snapshots and malformed repository metadata", () => {
	// ARRANGE - TAKE ONE ENTRY FROM A VALID SNAPSHOT
	const [first] = snapshot();

	// ACT & ASSERT - REJECT DUPLICATE SLUGS, MISSING ENTRIES AND INVALID HOMEPAGES
	assert.throws(() => validateSnapshot([first, first]), /duplicate slugs/);
	assert.throws(() => validateSnapshot([null]), /index 0/);
	assert.throws(() => validateSnapshot([{ ...first, homepageUrl: "not a URL" }]), /index 0/);

	// ARRANGE - SELECT A CONFIGURED REPOSITORY
	const selection = configuration.repositories[0];

	// ACT & ASSERT - REJECT INVALID CREATION DATES AND INCOMPLETE METADATA
	assert.throws(() => createGeneratedSideProject(repository("project-one", { created_at: "invalid" }), selection), /created_at/);
	assert.throws(() => createGeneratedSideProject({ name: "project-one" }, selection), /incompatible repository/);
});

// TEST FOR OFFLINE REFRESH OF CHECKED-IN PROJECTS
test("runs the refresh command offline without overwriting the checked-in projects", async (t) => {
	// ARRANGE - SAVE THE SNAPSHOT AND SIMULATE AN UNAVAILABLE SERVICE
	const file = "src/features/landing/generated/side-projects.json";
	const before = await readFile(file, "utf8");
	t.mock.method(globalThis, "fetch", async () => response({}, 503));
	t.mock.method(console, "warn", () => {});

	const log = t.mock.method(console, "log", () => {});

	// ACT - RUN THE REFRESH COMMAND
	await import("@/scripts/refresh.mts");

	// ASSERT - VERIFY THE REPORTED SOURCE AND UNCHANGED FILE
	assert.ok(log.mock.calls.some(({ arguments: [message] }) => message.includes("Side Projects refreshed from snapshot")));
	assert.equal(await readFile(file, "utf8"), before);
});

// TEST FOR REFRESH WITH AN UNREADABLE ETAG FILE
test("still refreshes projects when the optional ETag file is unreadable", async () => {
	// ARRANGE - PLACE A DIRECTORY AT THE CACHE FILE PATH AND CAPTURE WARNINGS
	await withFixture({}, async (projectDirectory) => {
		await mkdir(path.join(projectDirectory, ".cache", "github", "side-projects-example-user.etag"), { recursive: true });

		const warnings: string[] = [];

		// ACT - REFRESH FROM A RESPONSE WITH AN ETAG
		const result = await refresh(projectDirectory, async () => response([repository("project-one"), repository("project-two")], 200, { etag: '"v1"' }), warnings);

		// ASSERT - EXPECT FRESH PROJECTS AND BOTH CACHE WARNINGS
		assert.equal(result.source, "github");
		assert.ok(warnings.some((message) => message.includes("Ignoring the optional")));
		assert.ok(warnings.some((message) => message.includes("Unable to update")));
	});
});

// TEST FOR PROJECT OUTPUT IN CONFIGURATION ORDER
test("writes a valid response in the configuration order", async () => {
	// ARRANGE - START WITH AN EMPTY PROJECT DIRECTORY AND COUNT REQUESTS
	await withFixture({}, async (projectDirectory) => {
		let requestCount = 0;

		// ACT - RETURN REPOSITORIES IN REVERSE ORDER DURING REFRESH
		const result = await refresh(projectDirectory, async (url, init) => {
			requestCount += 1;

			// ASSERT - VERIFY THE PAGE SIZE AND GITHUB MEDIA TYPE
			assert.match(url, /per_page=100/);
			assert.equal(init.headers.Accept, "application/vnd.github+json");

			return response([repository("project-two"), repository("project-one")], 200, { etag: '"example"' });
		});

		// ASSERT - CHECK THE SINGLE REQUEST, ORDERED SLUGS AND SELECTED TOPICS
		assert.equal(result.source, "github");
		assert.equal(requestCount, 1);
		assert.deepEqual(
			result.snapshot.map((project) => project.slug),
			["example-user/project-one", "example-user/project-two"],
		);
		assert.deepEqual(result.snapshot[0]?.topics, ["portfolio", "static", "typescript"]);

		// ASSERT - COMPARE THE GENERATED FILE WITH THE RETURNED SNAPSHOT
		const generated = JSON.parse(await readFile(path.join(
			projectDirectory,
			"src",
			"features",
			"landing",
			"generated",
			"side-projects.json",
		), "utf8"));

		assert.deepEqual(generated, result.snapshot);
	});
});

// TEST FOR DETERMINISTIC TOPIC ORDERING
test("sorts topics deterministically by code point", () => {
	// ARRANGE - SELECT THE FIRST CONFIGURED PROJECT
	const [selection] = configuration.repositories;

	// ACT - GENERATE A PROJECT WITH UNSORTED AND ACCENTED TOPICS
	const project = createGeneratedSideProject(repository("project-one", {
		topics: ["zebra", "éclair", "alpha", "unused"],
	}), selection );

	// ASSERT - EXPECT THE FIRST THREE TOPICS IN CODE POINT ORDER
	assert.deepEqual(project.topics, ["alpha", "unused", "zebra"]);
});

// TEST FOR ONE REFRESH REQUEST PER GITHUB OWNER
test("refreshes every configured GitHub owner once", async () => {
	// ARRANGE - CONFIGURE PROJECTS FROM TWO OWNERS
	const multiOwnerConfiguration = {
		repositories: [
			{ githubUser: "example-user", name: "project-one" },
			{ githubUser: "other-owner", name: "project-two" },
		],
	};

	await withFixture({ config: multiOwnerConfiguration }, async (projectDirectory) => {
		const requestedUsers: string[] = [];

		// ACT - RECORD THE OWNER OF EACH REQUEST DURING REFRESH
		const result = await refresh(projectDirectory, async (url) => {
			const githubUser = new URL(url).pathname.split("/")[2];
			if (!githubUser) throw new Error("The GitHub request must include a user name.");

			requestedUsers.push(githubUser);

			return response(githubUser === "other-owner" ? [repository("project-two", { githubUser })] : [repository("project-one", { githubUser })]);
		});

		// ASSERT - CHECK THE REQUESTED OWNERS AND RESULTING PROJECT SLUGS
		assert.deepEqual(requestedUsers.sort(), ["example-user", "other-owner"]);
		assert.deepEqual(
			result.snapshot.map((project) => project.slug),
			["example-user/project-one", "other-owner/project-two"],
		);
	});
});

// TEST FOR ETAG REUSE AFTER A 304 RESPONSE
test("uses the optional ETag cache after GitHub returns 304", async () => {
	// ARRANGE - POPULATE THE CACHE WITH A TAGGED RESPONSE
	await withFixture({}, async (projectDirectory) => {
		await refresh(projectDirectory, async () =>
			response([repository("project-one"), repository("project-two")], 200, { etag: '"example"'}),
		);

		// ACT - REQUEST THE SAME REPOSITORIES AGAIN
		const result = await refresh(projectDirectory, async (_url, init) => {
			// ASSERT - VERIFY THE CONDITIONAL REQUEST HEADER
			assert.equal(init.headers["If-None-Match"], '"example"');
			return new Response(null, { status: 304 });
		});

		// ASSERT - EXPECT THE CACHED PROJECTS
		assert.equal(result.source, "cache");
	});
});

// TEST FOR EMPTY GITHUB REPOSITORY LISTS
test("rejects an empty GitHub response", async () => {
	// ARRANGE - CREATE A PROJECT SELECTION WITHOUT A SNAPSHOT
	await withFixture({}, async (projectDirectory) => {
		// ACT & ASSERT - REJECT A RESPONSE WITH NO REPOSITORIES
		await assert.rejects(
			refresh(projectDirectory, async () => response([])),
			/Configured Side Project "project-one" was not found\./,
		);
	});
});

// TEST FOR MISSING CONFIGURED REPOSITORIES
test("rejects a configured repository that is absent from GitHub", async () => {
	// ARRANGE - SET UP THE EXPECTED REPOSITORY NAMES
	await withFixture({}, async (projectDirectory) => {
		// ACT & ASSERT - REJECT A RESPONSE CONTAINING ONLY UNRELATED PROJECTS
		await assert.rejects(
			refresh(projectDirectory, async () => response([repository("unconfigured-project")])),
			/Configured Side Project "project-one" was not found\./,
		);
	});
});

// TEST FOR SNAPSHOT FALLBACK ON REQUEST TIMEOUT
test("keeps a valid snapshot after a timeout", async () => {
	// ARRANGE - PROVIDE A VALID SNAPSHOT AND COLLECT WARNINGS
	await withFixture({ existingSnapshot: snapshot() }, async (projectDirectory) => {
		const warnings = [];

		// ACT - LET THE REQUEST WAIT FOR CANCELLATION
		const result = await refresh(
			projectDirectory,
			(_url, { signal }) => rejectOnAbort(signal),
			warnings,
		);

		// ASSERT - CHECK THE SNAPSHOT SOURCE AND TIMEOUT WARNING
		assert.equal(result.source, "snapshot");
		assert.match(warnings[0] ?? "", /timed out/);
	});
});

// TEST FOR SNAPSHOT FALLBACK ON RESPONSE BODY TIMEOUT
test("keeps a valid snapshot when the GitHub response body times out", async () => {
	// ARRANGE - PROVIDE SAVED PROJECTS AND COLLECT WARNINGS
	await withFixture({ existingSnapshot: snapshot() }, async (projectDirectory) => {
		const warnings = [];

		// ACT - DELAY THE JSON BODY UNTIL THE REQUEST IS ABORTED
		const result = await refresh(
			projectDirectory,
			async (_url, { signal }) => ({
				status: 200,
				ok: true,
				headers: new Headers(),
				json: () => rejectOnAbort(signal),
			}),
			warnings,
		);

		// ASSERT - EXPECT THE SAVED DATA AND A TIMEOUT WARNING
		assert.equal(result.source, "snapshot");
		assert.match(warnings[0] ?? "", /timed out/);
	});
});

// TEST FOR SNAPSHOT FALLBACK ON NETWORK FAILURE
test("keeps a valid snapshot after a network error", async () => {
	// ARRANGE - SEED THE PROJECT DIRECTORY WITH A VALID SNAPSHOT
	await withFixture({ existingSnapshot: snapshot() }, async (projectDirectory) => {
		// ACT - SIMULATE A DISCONNECTED NETWORK
		const result = await refresh(projectDirectory, async () => { throw new Error("offline") });

		// ASSERT - EXPECT THE SAVED PROJECTS
		assert.equal(result.source, "snapshot");
	});
});

// TEST FOR SNAPSHOT FALLBACK ON GITHUB THROTTLING
test("keeps a valid snapshot after temporary GitHub limiting", async () => {
	// ARRANGE - SUPPLY A SNAPSHOT FOR THE CONFIGURED REPOSITORIES
	await withFixture({ existingSnapshot: snapshot() }, async (projectDirectory) => {
		// ACT - RETURN HTTP 429 DURING REFRESH
		const result = await refresh(projectDirectory, async () => response({}, 429));

		// ASSERT - EXPECT THE SNAPSHOT AS THE DATA SOURCE
		assert.equal(result.source, "snapshot");
	});
});

// TEST FOR SECONDARY GITHUB RATE LIMITS
test("keeps a valid snapshot after a secondary GitHub rate limit", async () => {
	// ARRANGE - KEEP A MATCHING SNAPSHOT AVAILABLE
	await withFixture({ existingSnapshot: snapshot() }, async (projectDirectory) => {
		// ACT - RETURN HTTP 403 WITH A RETRY DELAY
		const result = await refresh(projectDirectory, async () => response({}, 403, { "retry-after": "60" }));

		// ASSERT - EXPECT THE EXISTING SNAPSHOT
		assert.equal(result.source, "snapshot");
	});
});

// TEST FOR TEMPORARY GITHUB OUTAGES
test("keeps a valid snapshot after a temporary GitHub server error", async () => {
	// ARRANGE - START WITH A VALID PROJECT SNAPSHOT
	await withFixture({ existingSnapshot: snapshot() }, async (projectDirectory) => {
		// ACT - RETURN HTTP 503 DURING REFRESH
		const result = await refresh(projectDirectory, async () => response({}, 503));

		// ASSERT - EXPECT THE SNAPSHOT FALLBACK
		assert.equal(result.source, "snapshot");
	});
});

// TEST FOR MALFORMED PROJECT CONFIGURATION
test("rejects invalid configuration JSON", async () => {
	// ARRANGE - WRITE INVALID JSON TO THE CONFIGURATION FILE
	await withFixture({}, async (projectDirectory) => {
		await writeFile(path.join(projectDirectory, "config", "side-projects.json"), "{ invalid json", "utf8");

		// ACT & ASSERT - REJECT THE REFRESH WITH A CONFIGURATION ERROR
		await assert.rejects(refresh(projectDirectory, async () => response([])), /Side Projects configuration contains invalid JSON\./,);
	});
});

// TEST FOR NETWORK FAILURE WITHOUT A SNAPSHOT
test("fails when a temporary error has no snapshot fallback", async () => {
	// ARRANGE - PREPARE A PROJECT WITHOUT SAVED DATA
	await withFixture({}, async (projectDirectory) => {
		// ACT & ASSERT - REPORT THE MISSING FALLBACK WHEN OFFLINE
		await assert.rejects(
			refresh(projectDirectory, async () => { throw new Error("offline") }),
			/No valid Side Projects snapshot is available/,
		);
	});
});

// TEST FOR INVALID SNAPSHOTS BEFORE NETWORK ACCESS
test("rejects an invalid snapshot before requesting GitHub", async () => {
	// ARRANGE - SEED AN INCOMPLETE ENTRY AND TRACK OUTGOING REQUESTS
	await withFixture({ existingSnapshot: [{ slug: "project-one" }] }, async (projectDirectory) => {
		let requested = false;

		// ACT & ASSERT - REJECT THE MALFORMED SNAPSHOT ENTRY
		await assert.rejects(
			refresh(projectDirectory, async () => {
				requested = true;
				return response([])
			}),
			/Side Projects snapshot entry at index 0 is invalid\./,
		);

		// ASSERT - VERIFY THAT NO REQUEST WAS SENT
		assert.equal(requested, false);
	});
});

// TEST FOR INVALID GITHUB REPOSITORY URLS
test("rejects an invalid repository URL", async () => {
	// ARRANGE - PREPARE THE CONFIGURED GITHUB REPOSITORIES
	await withFixture({}, async (projectDirectory) => {
		// ACT & ASSERT - REJECT A REPOSITORY LINK ON ANOTHER DOMAIN
		await assert.rejects(refresh(projectDirectory, async () =>
			response([
				repository("project-one", { html_url: "https://example.com/project-one" }),
				repository("project-two"),
			])),
			/Repository URL is invalid: https:\/\/example\.com\/project-one/,
		);
	});
});

// TEST FOR INSECURE PROJECT HOMEPAGES
test("rejects a non-HTTPS homepage URL", async () => {
	// ARRANGE - PREPARE THE PROJECT SELECTION FOR A FRESH FETCH
	await withFixture({}, async (projectDirectory) => {
		// ACT & ASSERT - REJECT A HOMEPAGE SERVED OVER HTTP
		await assert.rejects(
			refresh(projectDirectory, async () => response([
				repository("project-one", { homepage: "http://example.com" }),
				repository("project-two"),
			])),
			/Homepage URL is invalid: http:\/\/example\.com/,
		);
	});
});

// TEST FOR MALFORMED GITHUB RESPONSES
test("rejects invalid GitHub JSON", async () => {
	// ARRANGE - CREATE A PROJECT DIRECTORY WITHOUT CACHED DATA
	await withFixture({}, async (projectDirectory) => {
		// ACT & ASSERT - REJECT A SUCCESSFUL RESPONSE CONTAINING INVALID JSON
		await assert.rejects(
			refresh(projectDirectory, async () => new Response("{", { status: 200 })),
			/GitHub returned invalid JSON for Side Projects\./,
		);
	});
});

for (const [description, cachedProjects] of [
	["an incompatible optional cache", []],
	["a cache with an invalid selected repository", [repository("project-one", { html_url: "https://example.com/project-one" }), repository("project-two")]],
] as const)
	// TEST FOR INCOMPATIBLE REPOSITORY CACHES
	test(`ignores ${description}`, async () => {
		// ARRANGE - SAVE THE INVALID CACHE VARIANT WITH A MATCHING ETAG
		await withFixture({}, async (projectDirectory) => {
			const cacheDirectory = path.join(projectDirectory, ".cache", "github");

			await mkdir(cacheDirectory, { recursive: true });
			await writeFile(path.join(cacheDirectory, "side-projects-example-user.etag"), '"example"\n', "utf8");
			await writeFile(path.join(cacheDirectory, "side-projects-example-user.raw.json"), `${JSON.stringify(cachedProjects)}\n`, "utf8");

			// ACT - REFRESH AGAINST A VALID GITHUB RESPONSE
			const result = await refresh(projectDirectory, async (_url, init) => {
				// ASSERT - OMIT THE STALE CONDITIONAL REQUEST HEADER
				assert.equal(init.headers["If-None-Match"], undefined);
				return response([repository("project-one"), repository("project-two")]);
			});

			// ASSERT - EXPECT FRESH DATA FROM GITHUB
			assert.equal(result.source, "github");
		});
	});
