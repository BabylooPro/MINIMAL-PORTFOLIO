import { initializeOverlays } from "@/src/components/utils/behavior/overlay";
import { initializeScrollStateController } from "@/src/components/utils/behavior/scroll-state-controller";
import { initializeProofWorkController } from "@/src/features/landing/utils/proof-work-controller";
import { initializeReadingHighlight } from "@/src/features/landing/utils/reading-highlight";

for (const initialize of [
	initializeProofWorkController,
	initializeScrollStateController,
	initializeReadingHighlight,
	initializeOverlays,
]) {
	try {
		initialize();
	} catch (error) {
		console.error(error);
	}
}
