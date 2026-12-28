export const desktopPointer = matchMedia("(min-width: 40rem) and (hover: hover) and (pointer: fine)");

let isTouchGesture = false;

addEventListener("pointerover", (event) => { isTouchGesture = event.pointerType === "touch" }, true);
addEventListener("keydown", () => { isTouchGesture = false }, true);

export function isDesktopGesture(): boolean {
	return desktopPointer.matches && !isTouchGesture;
}
