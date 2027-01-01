import { footer, header, reducedMotion } from "@/src/components/utils/behavior/header-scroll-state";
import { isDesktopGesture } from "@/src/components/utils/behavior/pointer-mode";

type VideoDefinition = {
	source: string;
	preview: string;
	label: string;
	counter: string;
	description: string;
};

export const initializeProofWorkController = (): void => {
	const carousel = document.querySelector<HTMLElement>("[data-videos]");
	if (!carousel) return;

	const videos: VideoDefinition[] = JSON.parse(carousel.dataset.videos as string);
	const total = videos.length;
	const reel = carousel.querySelector(".reel") as HTMLElement;
	const player = reel.querySelector("video") as HTMLVideoElement;
	const source = player.firstElementChild as HTMLSourceElement;
	const card = player.parentElement as HTMLElement;
	const loader = player.nextElementSibling as HTMLElement;
	const [previous, play, next] = reel.querySelectorAll("button");
	if (!previous || !play || !next) return;

	const previews = reel.querySelectorAll("img");
	const positions = Array.from(previews, (poster) => poster.dataset.proofWorkPreview);
	const counter = reel.nextElementSibling?.firstElementChild as HTMLElement;

	let index = 0;
	let first = 0;
	let visible = false;
	let pausedByController = true;
	let pending = 0;

	const stop = (): void => {
		if (!player.paused) pausedByController = true;
		player.pause();
	};

	const reveal = (): void => {
		loader.hidden = true;
	};

	const syncPlayback = (): void => {
		if (card.dataset.proofWorkPreview || ((!visible || document.hidden) && document.pictureInPictureElement !== player)) {
			stop();
			return;
		}
		if (!player.paused || !pausedByController) return;
		pausedByController = false;
		void player.play().catch((error: DOMException) => {
			if (error.name !== "NotAllowedError" || card.dataset.proofWorkPreview) return;
			pausedByController = true;
			reveal();
			play.hidden = false;
			if (player.muted) {
				document.addEventListener("pointerdown", syncPlayback, { once: true });
				document.addEventListener("keydown", syncPlayback, { once: true });
			}
		});
	};

	const load = (): void => {
		delete card.dataset.proofWorkPreview;
		if (pending) switchVideo(0);
		else {
			const video = videos[index] as VideoDefinition;
			counter.textContent = video.counter;
			(counter.nextElementSibling as HTMLElement).textContent = video.description;
			player.ariaLabel = video.label;
			player.poster = video.preview;
			loader.hidden = !visible;
			source.src = video.source;
			player.load();
			pausedByController = true;
			syncPlayback();
		}
	};

	const switchVideo = (step: number): void => {
		pending += step;
		if (card.dataset.proofWorkPreview) return;
		const direction = Math.sign(pending);
		pending -= direction;
		index = (index + direction + total) % total;
		stop();
		player.controls = reducedMotion.matches;
		play.hidden = true;

		// THE FOURTH POSTER KEEPS THE OUTGOING IMAGE VISIBLE WHILE THE NEW ONE SLIDES IN
		first = (first + direction + 4) % 4;
		previews.forEach((poster, slot) => {
			const position = (slot - first + 4) % 4;
			if (position === direction + 1) poster.src = (videos[(index + direction + total) % total] as VideoDefinition).preview;
			poster.dataset.proofWorkPreview = positions[position];
		});

		if (reducedMotion.matches || !visible || document.fullscreenElement === player) {
			load();
		} else {
			card.dataset.proofWorkPreview = positions[1 - direction];
			setTimeout(load, 270);
		}
	};

	previous.onclick = () => switchVideo(-1);
	player.onended = next.onclick = () => switchVideo(1);
	reel.onkeydown = (event) => {
		if (event.target === player || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
			event.preventDefault();
			switchVideo(event.key === "ArrowLeft" ? -1 : 1);
		}
	};

	let start: Touch | undefined;
	reel.ontouchstart = (event) => {
		const touch = event.touches[0];
		const ignore = event.touches[1] || (touch && event.target === player && player.controls && touch.clientY > player.getBoundingClientRect().bottom - 64);
		start = ignore ? undefined : touch;
	};
	reel.ontouchend = (event) => {
		const end = event.changedTouches[0];
		if (!start || !end) return;
		const delta = end.clientX - start.clientX;
		if (Math.abs(delta) > Math.max(40, Math.abs(start.clientY - end.clientY) * 1.5)) {
			event.preventDefault();
			switchVideo(delta > 0 ? -1 : 1);
		}
	};

	player.controls = reducedMotion.matches;
	player.onpointerenter = () => { if (isDesktopGesture()) player.controls = true };
	player.onpointerup = player.onfocus = () => { player.controls = true };
	play.onclick = syncPlayback;
	player.onplay = () => {
		play.hidden = true;
		pausedByController = false;
	};
	player.onplaying = player.onloadeddata = player.onerror = source.onerror = reveal;
	document.addEventListener("visibilitychange", syncPlayback);

	// IntersectionObserver margins are immutable. Rebuild only when a sticky bar changes size.
	let observer: IntersectionObserver;
	const resize = new ResizeObserver(() => {
		observer?.disconnect();
		observer = new IntersectionObserver(([entry], current) => {
			if (!entry || current !== observer) return;
			visible = entry.intersectionRatio >= 0.25;
			if (!visible && !reducedMotion.matches && (!player.paused || pausedByController)) player.controls = false;
			syncPlayback();
		}, {
			threshold: 0.25,
			rootMargin: `-${header.offsetHeight}px 0px -${footer.offsetHeight}px`,
		});
		observer.observe(player);
	});
	resize.observe(header, { box: "border-box" });
	resize.observe(footer, { box: "border-box" });
};
