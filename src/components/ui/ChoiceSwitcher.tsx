import type { ComponentPropsWithoutRef, ReactNode } from "react";

type Choice = {
	id: string;
	isSelected: boolean;
	label: string;
};

type LinkChoice = Choice & {
	linkProps: Omit<ComponentPropsWithoutRef<"a">, "aria-current" | "children" | "className"> & {
		href: string;
	};
};

type ButtonChoice = Choice & {
	buttonProps?: Omit<
		ComponentPropsWithoutRef<"button">,
		"aria-label" | "aria-pressed" | "children" | "className" | "type"
	> & Partial<Record<`data-${string}`, string>>;
	icon?: ReactNode;
};

type LinkChoiceSwitcherProps = {
	action: "link";
	choices: readonly LinkChoice[];
};

type ButtonChoiceSwitcherProps = {
	action: "button";
	choices: readonly ButtonChoice[];
};

type ChoiceSwitcherProps = LinkChoiceSwitcherProps | ButtonChoiceSwitcherProps;

function ChoiceList<T extends Choice>({ choices, renderChoice }: Readonly<{
	choices: readonly T[];
	renderChoice: (choice: T) => ReactNode;
}>) {
	return (
		<ul className="flex items-center text-sm">
			{choices.map((choice, index) => (
				<li className="flex items-center" key={choice.id}>
					{renderChoice(choice)}

					{index < choices.length - 1 ? (
						<span aria-hidden="true" className="mx-1 h-3 w-0.5 bg-(--border-color)" />
					) : null}
				</li>
			))}
		</ul>
	);
}

export function ChoiceSwitcher(props: ChoiceSwitcherProps) {
	if (props.action === "link") return (
		<ChoiceList
			choices={props.choices}
			renderChoice={({ isSelected, label, linkProps }) => (
				<a
					{...linkProps}
					aria-current={isSelected ? "page" : undefined}
					className={[
						// BASE
						"relative w-6 text-center",
						// TOUCH TARGET
						"after:absolute after:-inset-x-1.25 after:-top-3 after:-bottom-0.5",
						// SELECTION AND HOVER
						isSelected
							? "bg-(--foreground-color) font-medium text-(--background-color)! no-underline focus-visible:-outline-offset-2!"
							: "hover:bg-(--inactive-hover-color)"
					].join(" ")}
				>
					{label}
				</a>
			)}
		/>
	);

	return (
		<ChoiceList
			choices={props.choices}
			renderChoice={({ buttonProps, icon, isSelected, label }) => (
				<button
					{...buttonProps}
					aria-label={label}
					aria-pressed={isSelected}
					className={[
						// BASE
						"appearance-none relative px-1 py-0.5 sm:w-16",
						// TOUCH TARGET
						"after:absolute after:-inset-x-1.25 after:-inset-y-3 max-[23rem]:after:-inset-y-2.5 sm:after:inset-0",
						// PRESSED STATE
						"aria-pressed:bg-(--foreground-color) aria-pressed:font-medium aria-pressed:text-(--background-color)",
						// INACTIVE HOVER
						"aria-[pressed=false]:hover:bg-(--inactive-hover-color)",
						// FOCUS
						"focus-visible:outline-2 focus-visible:outline-current focus-visible:outline-solid focus-visible:-outline-offset-2",
					].join(" ")}
					type="button"
				>
					{icon ? (
						<span className="sm:hidden">{icon}</span>
					) : null}

					<span className={icon ? "hidden sm:inline" : undefined}>
						{label}
					</span>
				</button>
			)}
		/>
	);
}
