interface EmptyChallengeListProps {
	leagueName: string;
	totalCount: number;
	completedCount: number;
	searchQuery: string;
	showCompleted: boolean;
	onShowCompleted: () => void;
	onClearSearch: () => void;
}

const actionClass =
	"text-poe-gold underline transition-colors hover:text-poe-gold-bright";

export function EmptyChallengeList({
	leagueName,
	totalCount,
	completedCount,
	searchQuery,
	showCompleted,
	onShowCompleted,
	onClearSearch,
}: EmptyChallengeListProps) {
	const query = searchQuery.trim();
	const allComplete = totalCount > 0 && completedCount >= totalCount;

	if (!query && allComplete) {
		return (
			<div className="py-12 text-center">
				<p className="font-heading text-2xl text-poe-gold-bright">
					All {totalCount} challenges complete
				</p>
				<p className="mt-2 text-poe-text-dim">
					Every {leagueName} challenge is done.
				</p>
				{!showCompleted && (
					<button
						type="button"
						onClick={onShowCompleted}
						className={`mt-4 ${actionClass}`}
					>
						Show completed challenges
					</button>
				)}
			</div>
		);
	}

	return (
		<div className="py-12 text-center text-poe-text-dim">
			<p className="text-lg">
				{query
					? `No ${showCompleted ? "" : "unfinished "}challenges match "${query}".`
					: "No challenges match your filters."}
			</p>
			<div className="mt-3 flex justify-center gap-4">
				{!showCompleted && (
					<button
						type="button"
						onClick={onShowCompleted}
						className={actionClass}
					>
						Include completed
					</button>
				)}
				{query && (
					<button type="button" onClick={onClearSearch} className={actionClass}>
						Clear search
					</button>
				)}
			</div>
		</div>
	);
}
