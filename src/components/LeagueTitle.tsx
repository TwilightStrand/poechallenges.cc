import { gameNames } from "@/lib/league-routes";
import type { League } from "@/schemas";
import styles from "./Header.module.css";

export function LeagueTitle({ league }: { league: League }) {
	return (
		<h1 className="text-center sm:text-left">
			<span
				className={`${styles.titleGlow} block font-heading text-xl sm:text-2xl tracking-wider text-poe-gold-light uppercase leading-tight`}
			>
				{league.name} challenges
			</span>{" "}
			<span className="block -mt-0.5 text-[9px] sm:text-[10px] tracking-wider text-poe-text-dim font-heading">
				{gameNames[league.game]} {league.version}
			</span>
		</h1>
	);
}
