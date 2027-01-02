import RootLayout from "@/app/layout";

import { ExperienceSection } from "@/src/features/landing/ExperienceSection";
import { LanguagesSection } from "@/src/features/landing/LanguagesSection";
import { ProfileSection } from "@/src/features/landing/ProfileSection";
import { ProofWorkSection } from "@/src/features/landing/ProofWorkSection";
import { SideProjectsSection } from "@/src/features/landing/SideProjectsSection";
import { SkillsSection } from "@/src/features/landing/SkillsSection";

import type { Locale } from "@/src/lib/i18n/config";
import type { Dictionary } from "@/src/lib/i18n/dictionaries";

type PortfolioPageProps = {
	locale: Locale;
	dictionary: Dictionary;
	showSideProjects: boolean;
};

function PortfolioPage({ locale, dictionary, showSideProjects }: Readonly<PortfolioPageProps>) {
	const { messages, portfolio } = dictionary;

	return (
		<RootLayout dictionary={dictionary} locale={locale}>
			<main
				className={[
					// PAGE SPACING
					"mt-6 space-y-7 pb-10",
					// DESKTOP SPACING
					"sm:mt-[clamp(0.75rem,100svh-50rem,1.25rem)] sm:[&>section:first-child]:mb-[clamp(1rem,100svh-50rem,1.75rem)]",
				].join(" ")}
			>
				<ProfileSection
					summary={portfolio.summary}
					title={messages.sections.profile}
				/>

				<ProofWorkSection
					content={messages.proofWork}
					links={portfolio.links}
					locale={locale}
					title={messages.sections.proofWork}
				/>

				<SkillsSection
					skipLabel={messages.labels.skipSkills}
					skillGroups={portfolio.skillGroups}
					title={messages.sections.skills}
				/>

				<LanguagesSection
					languages={portfolio.languages}
					title={messages.sections.languages}
				/>

				{showSideProjects ? (
					<SideProjectsSection
						content={messages.sideProjects}
						locale={locale}
						title={messages.sections.sideProjects}
					/>
				) : null}

				<ExperienceSection
					experiences={portfolio.experiences}
					locale={locale}
					sinceLabel={messages.labels.since}
					selfTaughtLabel={messages.labels.selfTaught}
					title={messages.sections.experience}
				/>
			</main>
		</RootLayout>
	);
}

export default PortfolioPage;
