import { notFound } from "next/navigation";
import { leagues } from "@/data/leagues";
import { redirectToDefaultLeague } from "@/lib/default-league-redirect";

export const dynamic = "force-dynamic";

export default async function GameLeaguesPage({
	params,
}: {
	params: Promise<{ game: string }>;
}) {
	const { game } = await params;
	if (!Object.values(leagues).some((league) => league.game === game)) {
		notFound();
	}
	redirectToDefaultLeague();
}
