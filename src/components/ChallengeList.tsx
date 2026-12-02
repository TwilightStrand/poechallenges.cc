import type { ReactNode } from "react";
import type { FilteredChallenge } from "@/hooks/useFilters";
import { ChallengeCard } from "./ChallengeCard";

interface ChallengeListProps {
	items: FilteredChallenge[];
	onToggleSubtask: (challengeId: number, subtaskId: string) => void;
	onSetCounter: (challengeId: number, value: number) => void;
	onSetSubtaskCounter: (
		challengeId: number,
		subtaskId: string,
		value: number,
	) => void;
	leagueName?: string;
	ninjaLeague?: string;
	leagueId?: string;
	isLoggedIn?: boolean;
	firstCompletedAt?: Record<string, string>;
	emptyState: ReactNode;
}

export function ChallengeList({
	items,
	onToggleSubtask,
	onSetCounter,
	onSetSubtaskCounter,
	leagueName,
	ninjaLeague,
	leagueId,
	isLoggedIn,
	firstCompletedAt,
	emptyState,
}: ChallengeListProps) {
	if (items.length === 0) return emptyState;

	return (
		<div className="space-y-0.5">
			{items.map((item) => (
				<ChallengeCard
					key={item.challenge.id}
					challenge={item.challenge}
					guide={item.guide}
					progress={item.progress}
					onToggleSubtask={(subtaskId) =>
						onToggleSubtask(item.challenge.id, subtaskId)
					}
					onSetCounter={(value) => onSetCounter(item.challenge.id, value)}
					onSetSubtaskCounter={(subtaskId, value) =>
						onSetSubtaskCounter(item.challenge.id, subtaskId, value)
					}
					leagueName={leagueName}
					ninjaLeague={ninjaLeague}
					leagueId={leagueId}
					isLoggedIn={isLoggedIn}
					firstCompletedAt={firstCompletedAt?.[String(item.challenge.id)]}
				/>
			))}
		</div>
	);
}
