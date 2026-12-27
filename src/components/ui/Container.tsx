import type { PropsWithChildren } from "react";

export function Container({ children }: Readonly<PropsWithChildren>) {
	return (
		<div
			className={[
				// CONTENT WIDTH
				"mx-auto w-full max-w-2xl",
				// RESPONSIVE GUTTERS
				"px-4 sm:px-8",
			].join(" ")}
		>
			{children}
		</div>
	);
}
