export const desktopPointer = matchMedia("(min-width: 40rem) and (hover) and (pointer:fine)");

let isNonTouchGesture = true;

addEventListener("pointerover", (event) => { isNonTouchGesture = event.pointerType !== "touch" }, true);
addEventListener("keydown", () => { isNonTouchGesture = true }, true);

export const isDesktopGesture = (): boolean => {
	return desktopPointer.matches && isNonTouchGesture;
};
