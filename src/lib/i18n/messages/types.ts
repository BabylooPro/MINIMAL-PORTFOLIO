export type Messages = {
	meta: {
		title: string;
		description: string;
		ogDescription: string;
		socialImageAlt: string;
	};
	labels: {
		email: string;
		phone: string;
		languageSwitcher: string;
		downloadCv: string;
		close: string;
		present: string;
		backToPortfolio: string;
	};
	sections: {
		profile: string;
		proofWork: string;
		skills: string;
		languages: string;
		sideProjects: string;
		experience: string;
	};
	proofWork: {
		tooltipLabel: string;
		description: string;
		postscript: string;
		summary: string;
		previousVideo: string;
		video: string;
		nextVideo: string;
		videoCounterTemplate: string;
	};
	sideProjects: {
		createdLabel: string;
		repositoryLabel: string;
		liveDemoLabel: string;
		projects: {
			[repositorySlug: string]: {
				title: string;
				description: string;
			};
		};
	};
	footer: {
		backToTop: string;
		version: string;
		navigationLabel: string;
		privacy: string;
		legal: string;
	};
	theme: {
		legend: string;
		system: string;
		light: string;
		dark: string;
	};
	legalPages: {
		lastUpdated: string;
		privacy: {
			title: string;
			description: string;
			intro: string;
			themeTitle: string;
			themeDescription: string;
			languageTitle: string;
			languageDescription: string;
			cvDownloadTitle: string;
			cvDownloadDescription: string;
			hostingTitle: string;
			hostingDescription: string;
			hostingPrivacyPolicyLabel: string;
			externalLinksTitle: string;
			externalLinksDescription: string;
			contactTitle: string;
			contactDescription: string;
			emailProviderPrivacyPolicyLabel: string;
			rightsTitle: string;
			rightsDescription: string;
			retentionTitle: string;
			retentionDescription: string;
			updatesTitle: string;
			updatesDescription: string;
		};
		legal: {
			title: string;
			description: string;
			publisherTitle: string;
			publisherDescription: string;
			businessInformation: {
				title: string;
				legalFormLabel: string;
				legalFormValue: string;
				ownerLabel: string;
				ownerValue: string;
				addressLabel: string;
				addressValue: string;
				uidLabel: string;
				uidValue: string;
				commercialRegisterLabel: string;
				commercialRegisterValue: string;
			};
			contactTitle: string;
			contactDescription: string;
			responsibilityTitle: string;
			responsibilityDescription: string;
			intellectualPropertyTitle: string;
			intellectualPropertyDescription: string;
			sourceCodeLicenseLabel: string;
			externalLinksTitle: string;
			externalLinksDescription: string;
		};
	};
	notFound: {
		title: string;
		description: string;
	};
};
