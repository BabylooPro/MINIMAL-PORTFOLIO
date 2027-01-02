import type { ReactNode } from "react";

type ExternalLinkProps = {
	children: ReactNode;
	className: string;
	href: string;
};

export function ExternalLink({ children, className, href }: Readonly<ExternalLinkProps>) {
	return (
		<a className={`${className} items-center gap-1 hover:text-(--foreground-color)`} href={href} rel="noopener noreferrer" target="_blank">
			{children}

			<svg aria-hidden="true" className="size-4 shrink-0 sm:size-4.5" fill="none" viewBox="0 0 24 24">
				<path d="M10 4H3v17h17v-7M14 3h7v7M21 3 11 13" stroke="currentColor" strokeWidth="2.25" />
			</svg>
		</a>
	);
}
