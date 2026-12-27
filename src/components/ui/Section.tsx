import type { ComponentPropsWithoutRef } from "react";

type SectionProps = Omit<ComponentPropsWithoutRef<"section">, "aria-labelledby"> & {
	labelledBy: string;
};

export function Section({ children, labelledBy, ...props }: SectionProps) {
	return (
		<section {...props} aria-labelledby={labelledBy}>
			{children}
		</section>
	);
}

type SectionHeadingProps = {
	id: string;
	children: string;
	bordered?: boolean
};

export function SectionHeading({ id, children, bordered = true }: Readonly<SectionHeadingProps>) {
	return (
		<h2
			id={id}
			className={[
				// TYPOGRAPHY
				"text-balance font-semibold uppercase tracking-wider text-(--muted-color)",
				// OPTIONAL DIVIDER
				bordered ? "border-b" : "",
			].join(" ")}
		>
			{children}
		</h2>
	);
}
