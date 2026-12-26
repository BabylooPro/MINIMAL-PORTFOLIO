import type { SkillGroup } from "@/src/types/portfolio";

type Technology = readonly [name: string, icon?: string];

const sharedSkillGroups = [
	{
		id: "programming-languages",
		skills: [["C#", "csharp"], ["Python", "python"], ["Swift", "swift"], ["TypeScript", "typescript"], ["JavaScript", "javascript"], ["SQL", "database"]],
	},
	{
		id: "backend",
		skills: [[".NET / ASP.NET Core", "dotnet"], ["Django", "django"], ["Node.js / Express.js", "nodejs"]],
	},
	{
		id: "frontend",
		skills: [["React.js", "react"], ["Next.js", "nextjs"], ["HTML", "html5"], ["CSS", "css3"], ["Tailwind CSS", "tailwindcss"]],
	},
	{
		id: "mobile-desktop",
		skills: [["SwiftUI", "swift"], ["Flutter", "flutter"], ["Xamarin", "xamarin"], [".NET MAUI", "maui"]],
	},
	{
		id: "databases",
		skills: [["MySQL", "mysql"], ["PostgreSQL", "postgresql"], ["SQLite", "sqlite"], ["MongoDB", "mongodb"], ["Supabase", "supabase"]],
	},
	{
		id: "ai-integration",
		skills: [
			["LLM APIs", "network"],
			["MCP", "mcp"],
			["STT", "microphone"],
			["TTS", "speaker"],
			["Conversational AI", "chat"],
		],
	},
	{
		id: "devops-cloud",
		skills: [["Git", "git"], ["Docker", "docker"], ["Kubernetes", "kubernetes"], ["GitHub Actions", "github"], ["AWS", "aws"], ["GCP", "google"], ["Azure", "azure"]],
	},
	{
		id: "game-development",
		skills: [["Unity", "unity"], ["Three.js", "threejs"], ["Blender", "blender"], ["Lua", "lua"], ["SQF Syntax", "script"]],
	},
	{
		id: "platform",
		skills: [["Windows", "windows"], ["macOS", "apple"], ["Linux", "linux"], ["iOS", "apple"], ["Android", "android"], ["watchOS", "watchos"]],
	},
	{
		id: "system-administration",
		skills: [["Windows Server", "windows"], ["Linux Server", "linux"], ["FTP", "ftp"], ["SSH", "ssh"], ["VPS", "vps"], ["Dedicated Servers", "server"]],
	},
	{
		id: "practices",
		skills: [["REST APIs"], ["MVC"], ["MVVM"], ["CI/CD"], ["TDD"], ["BDD"], ["Agile/Scrum"], ["HERMES"]],
	},
] as const satisfies readonly { id: string; skills: readonly Technology[] }[];

type SharedGroup = (typeof sharedSkillGroups)[number];
type SharedSkill = SharedGroup["skills"][number];

export type LocalizedSkillGroupLabels = Record<SharedGroup["id"], string> & {
	terms?: Partial<Record<SharedSkill[0], string>>;
};

export function createSkillGroups(labels: LocalizedSkillGroupLabels): SkillGroup[] {
	return sharedSkillGroups.map(({ id, skills }) => ({
		id,
		label: labels[id],
		skills: skills.map(([name, icon]: SharedSkill) => ({ id: name, label: labels.terms?.[name] ?? name, icon })),
	}));
}
