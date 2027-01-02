import type { ReactNode } from "react";

import { Container } from "@/src/components/ui/Container";
import { Header } from "@/src/components/ui/Header";
import { Footer } from "@/src/features/landing/Footer";

import type { LegalPageId, Locale } from "@/src/lib/i18n/config";
import type { Dictionary } from "@/src/lib/i18n/dictionaries";

import "@/app/styles/global.css";

type RootLayoutProps = {
	children: ReactNode;
	dictionary: Dictionary;
	locale: Locale;
	page?: LegalPageId;
	usePageHeading?: boolean;
};

export default function RootLayout({ children, dictionary, locale, page, usePageHeading = page === undefined }: Readonly<RootLayoutProps>) {
	const { messages, portfolio } = dictionary;

	return (
		<div
			className={[
				// BASE
				"grid min-h-dvh grid-rows-[auto_1fr_auto] overflow-x-clip [&_main>:not(:has(.readable))]:overflow-x-clip",
				// POINTER AND SELECTION
				"cursor-default [&_:is(a,button)]:cursor-pointer [&_button]:select-none",
				// LINK TYPOGRAPHY
				"[&_a]:decoration-from-font [&_a]:underline-offset-[0.2em]",
				// LINK FOCUS AND SCROLL MARGINS
				"[&_a:focus-visible]:[outline:2px_solid_currentColor] [&_a:focus-visible]:outline-offset-4",
				"[&_main_*]:scroll-my-24 [&_main_:target]:scroll-mt-[clamp(6rem,30svh,10rem)]",
			].join(" ")}
			id="top"
		>
			<Header
				currentLocale={locale}
				labels={messages.labels}
				portfolio={portfolio}
				usePageHeading={usePageHeading}
				{...(page ? { page } : {})}
			/>

			<Container>
				{children}
			</Container>

			<Footer
				company={portfolio.company}
				currentLocale={locale}
				footer={messages.footer}
				theme={messages.theme}
				{...(page ? { currentPage: page } : {})}
			/>
		</div>
	);
}
