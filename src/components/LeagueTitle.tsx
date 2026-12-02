import Link from "next/link";
import { gameNames } from "@/lib/league-routes";
import { SITE_NAME } from "@/lib/site-metadata";
import type { League } from "@/schemas";
import styles from "./Header.module.css";

export function LeagueTitle({
	league,
	homeHref,
}: {
	league: League;
	homeHref: string;
}) {
	return (
		<div className="text-center sm:text-left">
			<Link
				href={homeHref}
				className="block text-[9px] sm:text-[10px] uppercase tracking-wider text-poe-text-dim font-heading transition-colors hover:text-poe-gold-light"
			>
				{SITE_NAME}
			</Link>
			<h1>
				<span
					className={`${styles.titleGlow} block font-heading text-xl sm:text-2xl tracking-wider text-poe-gold-light uppercase leading-tight`}
				>
					{league.name} challenges
				</span>{" "}
				<span className="block -mt-0.5 text-[9px] sm:text-[10px] tracking-wider text-poe-text-dim font-heading">
					{gameNames[league.game]} {league.version}
				</span>
			</h1>
		</div>
	);
}
