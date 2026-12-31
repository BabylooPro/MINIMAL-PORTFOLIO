import { InfoIcon } from "@/src/components/icons/InfoIcon";
import { Popover } from "@/src/components/ui/Popover";
import { Section } from "@/src/components/ui/Section";

import type { Locale } from "@/src/lib/i18n/config";
import type { Messages } from "@/src/lib/i18n/messages/types";
import { getMediaUrl } from "@/src/lib/media-origin";
import type { ExternalLink } from "@/src/types/portfolio";
import { renderTextWithPortfolioLinks } from "@/src/utils/renderTextWithPortfolioLinks";

type ProofWorkSectionProps = {
	content: Messages["proofWork"];
	links: readonly ExternalLink[];
	locale: Locale;
	title: string;
};

const videos = [
	{
		source: getMediaUrl("/videos/timelapse/1.mp4"),
		preview: "/videos/timelapse/previews/1.avif",
	},
	{
		source: getMediaUrl("/videos/timelapse/2.mp4"),
		preview: "/videos/timelapse/previews/2.avif",
	},
	{
		source: getMediaUrl("/videos/timelapse/3.mp4"),
		preview: "/videos/timelapse/previews/3.avif",
	},
	{
		source: getMediaUrl("/videos/timelapse/4.mp4"),
		preview: "/videos/timelapse/previews/4.avif",
	},
	{
		source: getMediaUrl("/videos/timelapse/5.mp4"),
		preview: "/videos/timelapse/previews/5.avif",
	},
	{
		source: getMediaUrl("/videos/timelapse/6.mp4"),
		preview: "/videos/timelapse/previews/6.avif",
	},
] as const satisfies readonly {
	source: string;
	preview: string;
}[];

const cardClass = [
	// CARD SIZE
	"relative aspect-square w-(--size)",
	// SLIDE POSITION
	"[--slide:0] [--x:calc((100cqw-var(--side))*var(--slide)/2)]",
].join(" ");

const transformClass = "transform-[translateX(var(--x))_scale(calc(1-abs(var(--slide))*(1-var(--scale))))]";

const previewBorderClass = [
	// BORDER POSITION
	"after:absolute after:inset-y-0 after:inset-x-[calc((var(--size)-100cqw)/2)] after:border-transparent",
	// SCALED OFFSETS
	"after:[--y:calc((var(--size)-var(--side))*abs(var(--slide))/2)] after:[--gap:calc((100cqw-var(--size))/2+var(--y))]",
	// PIXEL ALIGNMENT
	"after:[border-width:round(var(--y),1px)_round(var(--gap)-var(--x),1px)_round(var(--y),1px)_round(var(--gap)+var(--x),1px)]",
	// ONE-PIXEL STROKE
	"after:[box-shadow:inset_0_0_0_1px]",
].join(" ");

const overlayClass = "absolute inset-0 m-auto grid place-items-center text-white";

function VideoPreview({ position, src }: Readonly<{ position: "previous" | "center" | "next" | ""; src?: string | undefined }>) {
	return (
		<picture
			className={[
				// PREVIEW CARD
				cardClass,
				previewBorderClass,
				// SIDE PREVIEWS
				"has-data-[proof-work-preview=previous]:[--slide:-1] has-data-[proof-work-preview=next]:[--slide:1]",
				"has-[[data-proof-work-preview=previous],[data-proof-work-preview=next]]:text-(--edge-color)",
				// TRANSITION
				"motion-safe:[transition:var(--motion)]",
				// POINTER EVENTS AND LAYERING
				"pointer-events-none text-(--border-color) has-data-[proof-work-preview=center]:z-1 has-data-[proof-work-preview='']:opacity-0",
			].join(" ")}
		>
			<img
				alt=""
				className={[
					// IMAGE TRANSFORM
					transformClass,
					// IMAGE SURFACE
					"size-full border border-transparent object-cover",
					// FILTER TRANSITION
					"motion-safe:[transition:filter_.27s]",
					// SIDE PREVIEW FILTER
					"data-[proof-work-preview=previous]:filter-[grayscale(1)_brightness(.8)] data-[proof-work-preview=next]:filter-[grayscale(1)_brightness(.8)]",
				].join(" ")}
				data-proof-work-preview={position}
				loading="lazy"
				src={src}
			/>
		</picture>
	);
}

function VideoPreviewButton({ direction, label }: Readonly<{ direction: "previous" | "next"; label: string }>) {
	return (
		<button
			aria-label={label}
			className={[
				// BUTTON HIT AREA
				"z-11 flex h-(--side) w-[min(var(--side),(100%-var(--size))/2)] items-center p-1",
				// ARROW ALIGNMENT
				direction === "next" ? "justify-self-end justify-end" : "justify-self-start",
			].join(" ")}
			data-proof-work-direction={direction}
			type="button"
		>
			<svg aria-hidden="true" className={direction === "next" ? "rotate-180" : undefined} fill="none" viewBox="0 0 24 24" width="28">
				<path d="M16 4 8 12l8 8" stroke="black" strokeOpacity="0.7" strokeWidth="4" />
				<path d="M16 4 8 12l8 8" stroke="white" strokeWidth="2.25" />
			</svg>
		</button>
	);
}

export function ProofWorkSection({ content, links, locale, title }: Readonly<ProofWorkSectionProps>) {
	const total = String(videos.length);
	const clips = videos.map((video, index) => {
		const current = String(index + 1);
		return {
			...video,
			label: `${content.video} ${current}`,
			counter: `${current.padStart(2, "0")}/${total.padStart(2, "0")}`,
			description: content.videoCounterTemplate.replace("{current}", current).replace("{total}", total),
		};
	});
	const activeVideo = clips[0];
	if (!activeVideo) return null;

	return (
		<Section
			className={[
				// AVAILABLE SPACE
				"@container [--available:calc(100svh-env(safe-area-inset-top)-env(safe-area-inset-bottom))]",
				// PLAYER AND COUNTER SPACING
				"[--spacing-y:clamp(0.25rem,50svh-25.75rem,0.75rem)] sm:[--spacing-y:clamp(0.25rem,50svh-25.875rem,0.75rem)] print:hidden",
			].join(" ")}
			data-proof-work-carousel
			data-videos={JSON.stringify(clips)}
			highlight="items"
			labelledBy="proof-work-title"
			title={title}
			headingAction={
				<Popover id="proof-work" label={content.tooltipLabel} locale={locale} trigger={<InfoIcon />}>
					<p className="whitespace-pre-line">{renderTextWithPortfolioLinks(content.description, links)}</p>
					<p className="mt-1 text-(--muted-color) italic">{content.postscript}</p>
				</Popover>
			}
		>
			<p className="readable mt-2 w-fit before:w-[calc(100cqw+3rem)]">{content.summary}</p>

			<div
				className={[
					// LAYOUT AND TOUCH GESTURES
					"reel @container mt-(--spacing-y) grid isolate place-items-center overflow-x-clip [touch-action:pan-y_pinch-zoom] *:[grid-area:1/1]",
					// RESPONSIVE CARD SIZE
					"[--size:min(56vw,17rem,max(7rem,var(--available)-10.5rem))] [--scale:.75]",
					// RESERVE THE INTRO UNTIL THE PLAYER WOULD SHRINK BELOW 200PX, THEN FAVOR SCROLLING
					"sm:[--compact:min(16rem,max(54rem-var(--available),var(--available)-29rem))]",
					// ALLOW FOR THE EXPANDING INTRO SPACING AND THE STICKY BARS IN LANDSCAPE
					"sm:[--size:clamp(7rem,min(max(var(--compact),var(--available)-29.25rem),max(21.5rem,var(--available)-30.25rem),var(--available)-10rem),22rem)] sm:[--scale:.682]",
					// TRANSITION
					"[--motion:--slide_.27s_cubic-bezier(.22,.74,.25,1),color_.27s,filter_.27s,opacity_.16s]",
					// SIDE PREVIEW BORDER
					"[--edge-color:color-mix(in_srgb,var(--border-color)_55%,var(--background-color))]",
					// SIDE PREVIEW HOVER
					"hover:[&:has(>button:first-child:hover)_img[data-proof-work-preview=previous]]:filter-[grayscale(.75)_brightness(.94)]",
					"hover:[&:has(>button:last-child:hover)_img[data-proof-work-preview=next]]:filter-[grayscale(.75)_brightness(.94)]",
					// SIDE PREVIEW SIZE
					"[--side:calc(var(--size)*var(--scale))]",
					// FOCUS
					"**:focus-visible:[outline:2px_solid_white] **:focus-visible:-outline-offset-3",
				].join(" ")}
			>
				<VideoPreviewButton direction="previous" label={content.previousVideo} />
				<VideoPreview position="previous" src={videos.at(-1)?.preview} />
				<VideoPreview position="center" src={activeVideo.preview} />
				<VideoPreview position="next" src={videos[1].preview} />
				<VideoPreview position="" />

				<div
					className={[
						// ACTIVE CARD
						cardClass,
						transformClass,
						// SIDE PREVIEW POSITION
						"data-[proof-work-preview=previous]:[--slide:-1] data-[proof-work-preview=next]:[--slide:1]",
						// SIDE PREVIEW APPEARANCE
						"data-proof-work-preview:text-(--edge-color) data-proof-work-preview:filter-[grayscale(1)_brightness(.8)]",
						// TRANSITION
						"motion-safe:data-proof-work-preview:[transition:var(--motion)]",
						// PLAYER BORDER
						"z-10 overflow-hidden after:pointer-events-none after:absolute after:inset-0 after:z-1 after:border after:border-(--border-color)",
						// PLAYER VISIBILITY DURING TRANSITION
						"data-proof-work-preview:pointer-events-none data-proof-work-preview:opacity-0 data-proof-work-preview:[clip-path:inset(1px)]",
						"data-proof-work-preview:after:content-none",
					].join(" ")}
					data-proof-work-active-card
				>
					<video
						aria-label={activeVideo.label}
						className={[
							// INLINE PLAYER
							"size-full object-cover scheme-dark",
							// FULLSCREEN PLAYER
							"[:fullscreen,:-webkit-full-screen]:object-contain",
							// LOADING STATE
							"has-[+[data-proof-work-transition-loader]:not([hidden])]:opacity-0",
						].join(" ")}
						data-proof-work-player
						muted
						playsInline
						poster={activeVideo.preview}
						preload="none"
						tabIndex={0}
					>
						<source src={activeVideo.source} type="video/mp4" />
					</video>

					<div
						aria-hidden="true"
						className={[
							// LOADING OVERLAY
							`${overlayClass} pointer-events-none`,
							// DELAYED FADE
							"motion-safe:[transition:opacity_.1s_.2s] motion-safe:starting:opacity-0",
						].join(" ")}
						data-proof-work-transition-loader
						hidden
					>
						<span
							className={[
								// BASE
								"size-20 animate-spin rounded-full",
								// SPINNER BORDER
								"border-[3px] border-white border-t-transparent",
								// REDUCED MOTION
								"motion-reduce:animate-none",
							].join(" ")}
						/>
					</div>

					<button aria-label={content.play} className={`${overlayClass} size-12 bg-black/60`} hidden type="button">
						<svg aria-hidden="true" width="20" viewBox="0 0 20 20" fill="currentColor">
							<path d="M4 2v16l13-8z" />
						</svg>
					</button>
				</div>
				<VideoPreviewButton direction="next" label={content.nextVideo} />
			</div>

			<p aria-live="polite" aria-atomic="true" className="mt-(--spacing-y) text-center text-sm text-(--muted-color) [font-variant-numeric:tabular-nums]">
				<span aria-hidden="true" data-proof-work-counter>{activeVideo.counter}</span>
				<span className="sr-only">{activeVideo.description}</span>
			</p>
		</Section>
	);
}
