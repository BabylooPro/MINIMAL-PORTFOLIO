import { MoonIcon } from "@/src/components/icons/MoonIcon";
import { SunIcon } from "@/src/components/icons/SunIcon";
import { ChoiceSwitcher } from "@/src/components/ui/ChoiceSwitcher";

import type { Messages } from "@/src/lib/i18n/messages/types";

type ThemeSwitcherProps = {
	theme: Messages["theme"];
};

export function ThemeSwitcher({ theme }: Readonly<ThemeSwitcherProps>) {
	const preferences = [
		{
			buttonProps: { "data-theme-preference": "light" },
			icon: <SunIcon />,
			id: "light",
			isSelected: false,
			label: theme.light,
		},
		{
			buttonProps: { "data-theme-preference": "dark" },
			icon: <MoonIcon />,
			id: "dark",
			isSelected: false,
			label: theme.dark,
		},
	];

	return (
		<fieldset
			className={[
				// PRINT VISIBILITY
				"print:hidden",
				// FIELDSET RESET
				"m-0 min-is-0 flex-none p-0",
			].join(" ")}
		>
			<legend className="sr-only">{theme.legend}</legend>
			<ChoiceSwitcher action="button" choices={preferences} />
		</fieldset>
	);
}
