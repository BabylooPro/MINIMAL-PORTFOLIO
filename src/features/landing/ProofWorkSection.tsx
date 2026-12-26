import { InfoIcon } from "@/src/components/icons/InfoIcon";
import { Popover } from "@/src/components/ui/Popover";
import { Section, SectionHeading } from "@/src/components/ui/Section";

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

type Video = (typeof videos)[number];

type VideoPreviewButtonProps = {
	direction: "previous" | "next";
	label: string;
	positionClassName: "left-0" | "right-0";
	video: Video;
};

function VideoPreviewButton({ direction, label, positionClassName, video }: Readonly<VideoPreviewButtonProps>) {
	return (
		<button
			aria-label={label}
			className={[
				// PREVIEW CARD LAYOUT
				"absolute top-1/2 z-0 aspect-square w-[min(42vw,12rem,45svh)] -translate-y-1/2 overflow-hidden sm:w-[min(52vw,15rem,45svh)]",
				// PREVIEW CARD SURFACE
				"border border-(--border-color) p-0",
				// POINTER AND KEYBOARD FEEDBACK
				"group cursor-pointer transition-[scale] hover:scale-[1.1]",
				"focus-visible:scale-[1.1] focus-visible:outline-2 focus-visible:outline-current focus-visible:outline-solid focus-visible:-outline-offset-2",
				// SCALE TOWARD THE ACTIVE CARD
				direction === "previous" ? "origin-left" : "origin-right",
				// POSITION PARAMS CHOOSE
				positionClassName,
			].join(" ")}
			data-proof-work-direction={direction}
			type="button"
		>
			<img
				alt=""
				className="size-full object-cover grayscale opacity-70 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
				data-proof-work-preview={direction}
				loading="lazy"
				src={video.preview}
			/>

			<svg
				aria-hidden="true"
				className={[
					"pointer-events-none absolute top-1/2 size-8 -translate-y-1/2",
					direction === "previous" ? "left-1" : "right-1 rotate-180"
				].join(" ")}
				fill="none"
				viewBox="0 0 24 24"
			>
				<path d="M16 4 8 12l8 8" stroke="black" strokeOpacity="0.7" strokeWidth="4.5" />
				<path d="M16 4 8 12l8 8" stroke="white" strokeWidth="2.5" />
			</svg>
		</button>
	);
}

function formatVideoCounter(template: string, current: number, total: number): string {
	return template.replace("{current}", String(current)).replace("{total}", String(total));
}

export function ProofWorkSection({ content, links, locale, title }: Readonly<ProofWorkSectionProps>) {
	const activeVideo = videos[0];
	const previousVideo = videos.at(-1);
	const nextVideo = videos[1];

	if (!activeVideo || !previousVideo || !nextVideo) return null;

	return (
		<Section
			className="no-print"
			data-proof-work-carousel
			data-counter-template={content.videoCounterTemplate}
			data-video-label={content.video}
			data-videos={JSON.stringify(videos)}
			labelledBy="proof-work-title"
		>
			<div
				className={[
					"relative flex items-center gap-1",
					"after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:border-b after:border-(--muted-color)"
				].join(" ")}
			>
				<SectionHeading bordered={false} id="proof-work-title">
					{title}
				</SectionHeading>

				<Popover id="proof-work" label={content.tooltipLabel} locale={locale} trigger={<InfoIcon />}>
					<p className="whitespace-pre-line">{renderTextWithPortfolioLinks(content.description, links)}</p>
					<p className="mt-2 text-(--muted-color) italic">{content.postscript}</p>
				</Popover>
			</div>

			<p className="mt-2 text-sm leading-5">
				{content.summary}
			</p>

			<div className="mt-3">
				<div className="relative mx-auto h-[min(56vw,17rem,60svh)] w-full max-w-2xl sm:h-[min(72vw,22rem,60svh)]">
					<VideoPreviewButton
						direction="previous"
						label={content.previousVideo}
						positionClassName="left-0"
						video={previousVideo}
					/>

					<div
						className={[
							// CENTERED ACTIVE CARD
							"absolute left-1/2 top-1/2 z-10 w-[min(56vw,17rem,60svh)] -translate-x-1/2 -translate-y-1/2 sm:w-[min(72vw,22rem,60svh)]",
							// CARD SURFACE
							"relative aspect-square border border-transparent",
							"after:pointer-events-none after:absolute after:-inset-px after:z-10 after:border after:border-(--border-color)",
						].join(" ")}
						data-proof-work-active-card
					>
						<div className="absolute -inset-px overflow-hidden bg-black">
							<img
								alt=""
								aria-hidden="true"
								className="pointer-events-none absolute inset-0 z-10 size-full object-cover"
								data-proof-work-transition-preview
								hidden
								src={activeVideo.preview}
							/>

							<div
								aria-hidden="true"
								className="pointer-events-none absolute inset-0 z-20 grid place-items-center"
								data-proof-work-transition-loader
								hidden
							>
								<span className="size-20 animate-spin border-[3px] border-white border-t-transparent motion-reduce:animate-none" />
							</div>

							<video
								aria-label={`${content.video} 1`}
								className={[
									// NATIVE PLAYER UI
									"scheme-dark",
									// DEFAULT INLINE PLAYER
									"block aspect-square w-full object-cover",
									"data-[loading=true]:opacity-0",
									// FULLSCREEN PLAYER
									"[&:fullscreen]:aspect-auto [&:fullscreen]:object-contain",
									"[&:-webkit-full-screen]:aspect-auto [&:-webkit-full-screen]:object-contain",
								].join(" ")}
								data-proof-work-player
								muted
								playsInline
								poster={activeVideo.preview}
								preload="none" // NOTE: THE POSTER ALREADY PAINTS THE FIRST FRAME, SO NOTHING IS FETCHED BEFORE PLAYBACK
								tabIndex={0}
							>
								<source src={activeVideo.source} type="video/mp4" />
							</video>
						</div>
					</div>

					<VideoPreviewButton
						direction="next"
						label={content.nextVideo}
						positionClassName="right-0"
						video={nextVideo}
					/>
				</div>

				<p aria-live="polite" className="mt-3 text-center text-sm text-(--muted-color)" data-proof-work-counter>
					{formatVideoCounter(content.videoCounterTemplate, 1, videos.length)}
				</p>
			</div>
		</Section>
	);
}
