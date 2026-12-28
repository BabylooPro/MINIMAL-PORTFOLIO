import type { ReactNode } from "react";

import type { Locale } from "@/src/lib/i18n/config";
import { getDictionary } from "@/src/lib/i18n/dictionaries";

type PopoverProps = {
	children: ReactNode;
	id: string;
	label: string;
	locale: Locale;
	trigger: ReactNode;
};

export function Popover({ children, id, label, locale, trigger }: Readonly<PopoverProps>) {
	return (
		<div data-popover className="flex">
			<button
				aria-controls={id}
				aria-expanded="false"
				aria-label={label}
				className={[
					// BASE
					"relative flex size-6 items-center justify-center after:absolute after:-inset-y-1 after:-inset-x-1 text-(--muted-color)",
					// KEEP WEBKIT FROM SCROLLING THE RESTORED FOCUS PAST THE DESKTOP FOOTER
					"sm:scroll-mb-13!",
					// HOVER
					"hover:text-(--foreground-color)",
					// FOCUS
					"focus-visible:outline-2 focus-visible:outline-current focus-visible:outline-solid focus-visible:outline-offset-2",
				].join(" ")}
				data-popover-trigger
				type="button"
			>
				{trigger}
			</button>

			<div className="fixed inset-0 z-20 hidden [backdrop-filter:blur(8px)] has-[+:modal]:block" data-popover-backdrop />

			<dialog
				aria-labelledby={`${id}-title`}
				className={[
					// PLACEMENT
					"absolute left-1/2 top-[calc(100%+0.5rem)] z-50 m-0 w-max max-w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 overflow-y-auto",
					"data-[side=down]:z-30 data-[side=up]:top-auto data-[side=up]:bottom-[calc(100%+0.5rem)]",
					// MODAL LAYOUT
					"[:modal]:fixed [:modal]:top-1/2 [:modal]:bottom-auto [:modal]:z-50 [:modal]:-translate-y-1/2 max-h-[calc(100dvh-2rem)] backdrop:bg-transparent",
					// SURFACE AND TYPOGRAPHY
					"border border-(--border-color) bg-(--background-color) text-sm leading-5 text-(--body-color) [box-shadow:var(--shadow-lg)]",
				].join(" ")}
				data-popover-panel
				id={id}
			>
				<button
					aria-label={getDictionary(locale).messages.labels.close}
					className={[
						// BASE
						"absolute right-2 top-2 after:absolute after:-inset-2 flex size-6 items-center justify-center text-lg leading-none text-(--muted-color)",
						// DESKTOP VISIBILITY
						"[dialog:not(:modal)_&]:hidden",
						// HOVER
						"hover:text-(--foreground-color)",
						// FOCUS
						"focus-visible:outline-2 focus-visible:outline-current focus-visible:outline-solid focus-visible:outline-offset-2",
					].join(" ")}
					data-popover-close
					type="button"
				>
					<span aria-hidden="true">×</span>
				</button>

				<div className="p-3 [dialog:modal_&]:pr-11">
					{children}
				</div>
			</dialog>
		</div>
	);
}
