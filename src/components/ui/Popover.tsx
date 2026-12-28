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

			<div
				className={[
					// TOUCH BACKDROP
					"fixed inset-0 z-20 [backdrop-filter:blur(8px)]",
					// DESKTOP VISIBILITY
					"[@media(min-width:40rem)_and_(hover:hover)_and_(pointer:fine)]:hidden",
				].join(" ")}
				data-popover-backdrop
				hidden
			/>

			<dialog
				aria-labelledby={`${id}-title`}
				className={[
					// TOUCH LAYOUT
					"m-0 backdrop:bg-transparent fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-max max-w-[min(24rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto",
					// SURFACE AND TYPOGRAPHY
					"border border-(--border-color) bg-(--background-color) text-sm leading-5 text-(--body-color) shadow-lg",
					// DESKTOP PLACEMENT
					"[@media(min-width:40rem)_and_(hover:hover)_and_(pointer:fine)]:absolute",
					"[@media(min-width:40rem)_and_(hover:hover)_and_(pointer:fine)]:top-[calc(100%+0.5rem)]",
					"[@media(min-width:40rem)_and_(hover:hover)_and_(pointer:fine)]:translate-y-0",
					"[@media(min-width:40rem)_and_(hover:hover)_and_(pointer:fine)]:z-30",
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
						"[@media(min-width:40rem)_and_(hover:hover)_and_(pointer:fine)]:hidden",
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

				<div className="p-3 pr-11 [@media(min-width:40rem)_and_(hover:hover)_and_(pointer:fine)]:pr-3">
					{children}
				</div>
			</dialog>
		</div>
	);
}
