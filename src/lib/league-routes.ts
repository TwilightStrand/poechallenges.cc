import type { Game, League } from "@/schemas";

export const gameNames: Record<Game, string> = {
	poe1: "Path of Exile",
	poe2: "Path of Exile 2",
};

export function leaguePath(league: Pick<League, "game" | "id">): string {
	return `/${league.game}/league/${league.id}`;
}
