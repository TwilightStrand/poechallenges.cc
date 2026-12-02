import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { Footer } from "@/components/Footer";
import { defaultLeague, leaguesNewestFirst } from "@/data/leagues";
import { leaguePath } from "@/lib/league-routes";
import { subpageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = subpageMetadata({
	title: "About",
	description:
		"What the Path of Exile Challenge Tracker does, where its guides and prices come from, and how your progress is stored.",
	path: "/about",
});

const linkClass = "text-poe-gold transition-colors hover:text-poe-gold-bright";

export default function AboutPage() {
	const current = defaultLeague;
	const past = leaguesNewestFirst().filter(
		(league) => league.id !== current.id,
	);

	return (
		<>
			<main className="mx-auto max-w-3xl px-4 py-8 text-poe-text">
				<Link href={leaguePath(current)} className={`${linkClass} text-sm`}>
					&larr; Back to the tracker
				</Link>
				<h1 className="mt-4 font-heading text-3xl text-poe-gold-light">
					About the Path of Exile Challenge Tracker
				</h1>

				<div className="mt-4 space-y-4 text-sm leading-relaxed">
					<p>
						A checklist for Path of Exile league challenges. Each challenge
						shows its subtasks, a progress counter, guide tips and, where an
						item can be bought, a trade link and a current price.
					</p>

					<h2 className="pt-2 font-heading text-poe-gold-light text-xl">
						Leagues
					</h2>
					<p>
						Current league:{" "}
						<Link href={leaguePath(current)} className={linkClass}>
							<strong>{current.name}</strong> ({current.version})
						</Link>
						, {current.challenges.length} challenges.
					</p>
					{past.length > 0 && (
						<p>
							Earlier leagues:{" "}
							{past.map((league, index) => (
								<Fragment key={league.id}>
									{index > 0 && ", "}
									<Link href={leaguePath(league)} className={linkClass}>
										{league.name} ({league.version})
									</Link>
								</Fragment>
							))}
							.
						</p>
					)}

					<h2 className="pt-2 font-heading text-poe-gold-light text-xl">
						Your progress
					</h2>
					<p>
						Without an account, progress is kept in your browser and is never
						stored on the server. Sign in with GitHub to keep it across devices.
						The &ldquo;Import from PoE&rdquo; bookmarklet reads your challenge
						page on pathofexile.com and fills in what you have already done. The
						site has no analytics.
					</p>

					<h2 className="pt-2 font-heading text-poe-gold-light text-xl">
						Guides, prices and trade links
					</h2>
					<p>
						Challenge data is taken from{" "}
						<a
							href="https://poedb.tw"
							target="_blank"
							rel="noopener noreferrer"
							className={linkClass}
						>
							poedb.tw
						</a>
						. Guide tips are written by players. Prices come from{" "}
						<a
							href="https://poe.ninja"
							target="_blank"
							rel="noopener noreferrer"
							className={linkClass}
						>
							poe.ninja
						</a>
						, with a few manual corrections, and refresh every few minutes.
						Trade links only show instant-buyout listings, which keeps out
						price-fixing listings.
					</p>

					<h2 className="pt-2 font-heading text-poe-gold-light text-xl">
						Contributing
					</h2>
					<p>
						The source is on GitHub. Guide fixes and new tips are welcome on{" "}
						<a
							href="https://github.com/TwilightStrand/poechallenges.cc"
							target="_blank"
							rel="noopener noreferrer"
							className={linkClass}
						>
							GitHub
						</a>
						.
					</p>
				</div>
			</main>
			<Footer />
		</>
	);
}
