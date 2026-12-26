export const performanceBudget = {
	javascript: {
		maximumControllerGzipBytes: 4_385,
		maximumRootExecutableGzipBytes: 5_068,
		maximumLocalizedExecutableGzipBytes: 4_757,
		expectedFileCount: 1,
	},
	css: {
		maximumGzipBytes: 7_700,
		expectedFileCount: 1,
	},
	html: {
		maximumGzipBytesPerPage: 10_000,
		maximumGzipBytesByPath: {
			"de/index.html": 11_064,
			"en/index.html": 10_830,
			"fr/index.html": 11_228,
		},
		expectedOutputPaths: [
			"404.html",
			"de/404.html",
			"de/index.html",
			"de/legal/index.html",
			"de/privacy/index.html",
			"en/404.html",
			"en/index.html",
			"en/legal/index.html",
			"en/privacy/index.html",
			"fr/404.html",
			"fr/index.html",
			"fr/legal/index.html",
			"fr/privacy/index.html",
			"index.html",
		],
	},
	inlineScripts: {
		maximumThemeBootstrapGzipBytes: 1_000,
		maximumLocaleRedirectGzipBytes: 500,
	},
	media: {
		expectedPreviewCount: 6,
		maximumPreviewFileBytes: 25_000,
		maximumPreviewTotalBytes: 120_000,
		maximumSocialImageBytes: 250_000,
	},
	architecture: {
		expectedReactRuntimeBytes: 0,
		expectedThirdPartyRuntimeRequests: 0,
		expectedExternalFonts: 0,
		expectedClientHydration: false,
		expectedClientI18nRuntime: false,
		allowedRuntimeOrigins: ["https://media.maxremy.dev"],
	},
};
