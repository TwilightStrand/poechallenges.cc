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
	matchKeys: string[];
}

export function leagueMatchKeys(
	league: Pick<League, "id" | "name" | "ninjaLeague">,
): string[] {
	const keys = [league.id, league.ninjaLeague, league.name]
		.filter((key): key is string => key !== undefined)
		.map((key) => key.trim().toLowerCase());
	return [...new Set(keys)];
}

export function resolveLeague<T extends { matchKeys: string[] }>(
	imported: string,
	candidates: T[],
): T | undefined {
	const key = imported.trim().toLowerCase();
	if (!key) return undefined;
	return candidates.find((candidate) => candidate.matchKeys.includes(key));
}

export type ImportTarget =
	| { kind: "current" }
	| { kind: "other"; href: string }
	| { kind: "unknown" };

export function importTarget(
	importedLeague: string,
	currentLeagueId: string,
	leagueOptions: LeagueOption[],
): ImportTarget {
	const target = resolveLeague(importedLeague, leagueOptions);
	if (!target) return { kind: "unknown" };
	if (target.id === currentLeagueId) return { kind: "current" };
	return { kind: "other", href: target.href };
}
