import type { Game, League } from "@/schemas";

export const gameNames: Record<Game, string> = {
	poe1: "Path of Exile",
	poe2: "Path of Exile 2",
};

export function leaguePath(league: Pick<League, "game" | "id">): string {
	return `/${league.game}/league/${league.id}`;
}

export interface LeagueOption {
	id: string;
	name: string;
	href: string;
}

export type ImportTarget =
	| { kind: "current" }
	| { kind: "other"; href: string }
	| { kind: "unknown" };

export function importTarget(
	leagueId: string | undefined,
	currentLeagueId: string,
	leagueOptions: LeagueOption[],
): ImportTarget {
	if (leagueId === currentLeagueId) return { kind: "current" };
	const target = leagueOptions.find((option) => option.id === leagueId);
	return target ? { kind: "other", href: target.href } : { kind: "unknown" };
}
