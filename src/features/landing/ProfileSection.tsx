import { Section } from "@/src/components/ui/Section";

type ProfileSectionProps = {
	title: string;
	summary: string;
};

export function ProfileSection({ summary, title }: Readonly<ProfileSectionProps>) {
	const paragraphOccurrences = new Map<string, number>();

	const paragraphs = summary.split("\n").map((content) => {
		const occurrence = paragraphOccurrences.get(content) ?? 0;
		paragraphOccurrences.set(content, occurrence + 1);

		return { content, id: `${content}-${occurrence}` };
	});

	return (
		<Section id="profile" labelledBy="profile-title" title={title}>
			{paragraphs.map((paragraph) => (
				<p key={paragraph.id} className="leading-6 first:mt-2">
					{paragraph.content}
				</p>
			))}
		</Section>
	);
}
