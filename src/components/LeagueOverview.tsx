import Markdown, { type Components } from "react-markdown";
import type { League, LeagueGuide } from "@/schemas";
import styles from "./ChallengeTracker.module.css";
import headerStyles from "./Header.module.css";
import { LeagueTitle } from "./LeagueTitle";

const markdownComponents: Components = {
	a: ({ children }) => <>{children}</>,
};

export function LeagueOverview({
	league,
	guide,
	homeHref,
}: {
	league: League;
	guide?: LeagueGuide;
	homeHref: string;
}) {
	const tipsById = new Map(
		guide?.challenges.map((g) => [g.challengeId, g.tips]) ?? [],
	);

	return (
		<main className="mx-auto max-w-4xl px-4 py-8">
			<div className={`${styles.panel} rounded-lg overflow-hidden`}>
				<header
					className={`${headerStyles.header} px-4 py-4 sm:px-6 sm:py-5 rounded-t-lg`}
				>
					<LeagueTitle league={league} homeHref={homeHref} />
				</header>

				<div className={styles.separator} />

				<ol className="p-2 space-y-0.5">
					{league.challenges.map((challenge) => {
						const tips = tipsById.get(challenge.id);
						return (
							<li key={challenge.id}>
								<details className="px-4 py-3">
									<summary className="cursor-pointer font-heading text-poe-gold-light font-semibold text-sm">
										{challenge.name}
									</summary>
									<div className="pt-2 space-y-2 text-sm leading-relaxed text-poe-text">
										<p>{challenge.description}</p>
										{tips && (
											<Markdown components={markdownComponents}>
												{tips}
											</Markdown>
										)}
									</div>
								</details>
							</li>
						);
					})}
				</ol>
			</div>
		</main>
	);
}
