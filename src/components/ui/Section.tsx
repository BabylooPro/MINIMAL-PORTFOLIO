import type { ComponentPropsWithoutRef, ReactNode } from "react";

type SectionProps = Omit<ComponentPropsWithoutRef<"section">, "aria-labelledby"> & {
	labelledBy: string;
	title: string;
	headingAction?: ReactNode;
	beforeHeading?: ReactNode;
	highlight?: "section" | "items" | "none";
};

export function Section({ children, labelledBy, title, headingAction, beforeHeading, highlight = "section", ...props }: Readonly<SectionProps>) {
	const heading = (
		<h2
			id={labelledBy}
			className={[
				// TYPOGRAPHY
				"text-balance font-semibold uppercase tracking-wider text-(--muted-color)",
				// DIVIDER
				headingAction ? "" : "border-b",
			].join(" ")}
		>
			{title}
		</h2>
	);

	return (
		<section {...props} aria-labelledby={labelledBy}>
			{beforeHeading}

			{headingAction ? (
				<div className="relative flex items-center gap-1 border-b border-(--muted-color)">
					{heading}
					{headingAction}
				</div>
			) : heading}

			{highlight === "section" ? <div className="readable">{children}</div> : children}
		</section>
	);
}
