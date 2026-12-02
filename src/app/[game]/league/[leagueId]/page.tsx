import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChallengeTracker } from "@/components/ChallengeTracker";
import { LeagueOverview } from "@/components/LeagueOverview";
import { ShaderBackground } from "@/components/ShaderBackground";
import { guides as staticGuides } from "@/data/guides";
import {
	defaultLeague,
	findLeague,
	leagues,
	leaguesNewestFirst,
} from "@/data/leagues";
import { loadGuides } from "@/lib/guides-content";
import { gameNames, leagueMatchKeys, leaguePath } from "@/lib/league-routes";
import { subpageMetadata } from "@/lib/site-metadata";

interface LeagueParams {
	game: string;
	leagueId: string;
}

interface LeaguePageProps {
	params: Promise<LeagueParams>;
}

export const dynamicParams = false;

export function generateStaticParams(): LeagueParams[] {
	return Object.values(leagues).map((league) => ({
		game: league.game,
		leagueId: league.id,
	}));
}

async function resolveLeague(params: Promise<LeagueParams>) {
	const { game, leagueId } = await params;
	const league = findLeague(game, leagueId);
	if (!league) notFound();
	return league;
}

export async function generateMetadata({
	params,
}: LeaguePageProps): Promise<Metadata> {
	const league = await resolveLeague(params);
	return subpageMetadata({
		title: `${league.name} challenges`,
		description: `All ${league.challenges.length} ${league.name} challenges for ${gameNames[league.game]} ${league.version}: every subtask, guide tips, poe.ninja prices and instant-buyout trade links.`,
		path: leaguePath(league),
	});
}

export default async function LeaguePage({ params }: LeaguePageProps) {
	const league = await resolveLeague(params);
	const guide = loadGuides(leagues, staticGuides)[league.id];
	const homeHref = leaguePath(defaultLeague);
	const leagueOptions = leaguesNewestFirst().map((l) => ({
		id: l.id,
		name: `${l.name} (${l.version})`,
		href: leaguePath(l),
		matchKeys: leagueMatchKeys(l),
	}));

	return (
		<>
			<ShaderBackground />
			<ChallengeTracker
				league={league}
				guide={guide}
				leagueOptions={leagueOptions}
				homeHref={homeHref}
				fallback={
					<LeagueOverview league={league} guide={guide} homeHref={homeHref} />
				}
			/>
		</>
	);
}
