import type { ReactNode } from "react";
import type { ExternalLink } from "@/src/types/portfolio";

import { isExternalHttpLink } from "@/src/utils/isExternalHttpLink";

export function renderTextWithPortfolioLinks(text: string, links: readonly ExternalLink[]): ReactNode[] {
	const content: ReactNode[] = [];
	let remainingText = text;
	let key = 0;

	while (remainingText.length > 0) {
		const nextLink = links
			.map((link) => ({ index: remainingText.indexOf(link.label), link }))
			.filter((match) => match.index >= 0)
			.sort((first, second) => first.index - second.index || second.link.label.length - first.link.label.length)[0];

		if (!nextLink) { content.push(remainingText); break; }
		if (nextLink.index > 0) content.push(remainingText.slice(0, nextLink.index));

		content.push(
			<a
				className={[
					// TYPOGRAPHY
					"font-medium text-(--foreground-color)",
					// UNDERLINE
					"underline underline-offset-2",
				].join(" ")}
				href={nextLink.link.href} key={`${nextLink.link.href}-${key}`}
				rel={isExternalHttpLink(nextLink.link.href) ? "noopener noreferrer" : undefined}
				target={isExternalHttpLink(nextLink.link.href) ? "_blank" : undefined}
			>
				<b>{nextLink.link.label}</b>
			</a>,
		);

		remainingText = remainingText.slice(nextLink.index + nextLink.link.label.length);
		key += 1;
	}

	return content;
}
