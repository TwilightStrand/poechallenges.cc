import { leaguePath } from "@/lib/league-routes";
import type { League } from "@/schemas";
import { afflictionLeague } from "./affliction";
import { allflameLeague } from "./allflame";
import { covensLeague } from "./covens";
import { keepersLeague } from "./keepers";
import { mirageLeague } from "./mirage";
import { necropolisLeague } from "./necropolis";
import { settlersLeague } from "./settlers";

export const leagues: Record<string, League> = {
	[afflictionLeague.id]: afflictionLeague,
	[allflameLeague.id]: allflameLeague,
	[covensLeague.id]: covensLeague,
	[keepersLeague.id]: keepersLeague,
	[mirageLeague.id]: mirageLeague,
	[necropolisLeague.id]: necropolisLeague,
	[settlersLeague.id]: settlersLeague,
};

export const defaultLeague = covensLeague;

export function findLeague(game: string, leagueId: string): League | undefined {
	const league = leagues[leagueId];
	return league?.game === game ? league : undefined;
}

export function leaguesNewestFirst(): League[] {
	return Object.values(leagues).sort((a, b) =>
		b.startDate.localeCompare(a.startDate),
	);
}

export function safeReturnPath(
	...candidates: (string | null | undefined)[]
): string {
	const known = new Set(Object.values(leagues).map(leaguePath));
	return (
		candidates.find((candidate) => candidate && known.has(candidate)) ??
		leaguePath(defaultLeague)
	);
}
