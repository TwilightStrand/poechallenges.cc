"use client";

import {
	describeCounter,
	describeRegression,
	formatTimeAgo,
	type ImportDiff,
	isEmptyDiff,
} from "@/lib/import-diff";
import type { PlayerProgress } from "@/schemas";

interface ImportPlan {
	applied: PlayerProgress;
	diff: ImportDiff;
	previousSync: string | null;
}

interface ImportModalProps {
	error: string | null;
	plan: ImportPlan | null;
	leagueName: string;
	onConfirm: () => void;
	onCancel: () => void;
}

function DiffSection({
	title,
	items,
	tone = "text-poe-text-bright",
}: {
	title: string;
	items: { key: string; label: string }[];
	tone?: string;
}) {
	if (items.length === 0) return null;
	return (
		<div>
			<h3 className="text-poe-gold text-xs uppercase tracking-wide mb-1">
				{title} ({items.length})
			</h3>
			<ul className={`space-y-0.5 text-sm ${tone}`}>
				{items.map((item) => (
					<li key={item.key}>{item.label}</li>
				))}
			</ul>
		</div>
	);
}

export function ImportModal({
	error,
	plan,
	leagueName,
	onConfirm,
	onCancel,
}: ImportModalProps) {
	const diff = plan?.diff;

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
			<div className="flex max-h-[90vh] w-full max-w-md flex-col rounded border border-poe-border bg-poe-bg-card p-6 shadow-2xl">
				<h2 className="font-heading text-poe-gold-light text-lg mb-4">
					Import Progress
				</h2>

				{plan && diff ? (
					<>
						<div className="space-y-1 text-sm text-poe-text">
							<p>
								Account:{" "}
								<span className="text-poe-text-bright">
									{plan.applied.accountName || "Unknown"}
								</span>
							</p>
							<p>
								League:{" "}
								<span className="text-poe-text-bright">{leagueName}</span>
							</p>
							<p>
								Challenges:{" "}
								<span className="text-poe-text-bright">
									{diff.completedBefore} → {diff.completedAfter} / {diff.total}{" "}
									completed
								</span>
							</p>
							<p>
								Previous sync:{" "}
								<span className="text-poe-text-bright">
									{plan.previousSync
										? formatTimeAgo(plan.previousSync)
										: "unknown"}
								</span>
							</p>
						</div>

						<div className="mt-4 min-h-0 flex-1 space-y-3 overflow-y-auto border-t border-poe-border pt-3">
							{diff.baseline === "unreadable" ? (
								<p className="text-sm text-poe-text-dim">
									Your current progress couldn't be read, so the changes can't
									be listed. Importing replaces it.
								</p>
							) : isEmptyDiff(diff) ? (
								<p className="text-sm text-poe-text-dim">
									Nothing new compared to your current progress.
								</p>
							) : (
								<>
									<DiffSection
										title="Newly completed"
										items={diff.completedChallenges.map((c) => ({
											key: String(c.challengeId),
											label: c.name,
										}))}
									/>
									<DiffSection
										title="New subtasks"
										items={diff.completedSubtasks.map((s) => ({
											key: s.subtaskId,
											label: `${s.challengeName}: ${s.name}`,
										}))}
									/>
									<DiffSection
										title="Counters up"
										items={diff.counterIncreases.map((c) => ({
											key: c.subtaskId ?? String(c.challengeId),
											label: describeCounter(c),
										}))}
									/>
									<DiffSection
										title="Went backwards"
										items={diff.regressions.map((r) => ({
											key: `${r.kind}-${r.kind === "challenge" ? r.challengeId : (r.subtaskId ?? r.challengeId)}`,
											label: describeRegression(r),
										}))}
										tone="text-poe-red"
									/>
								</>
							)}
						</div>

						<div className="mt-6 flex gap-3">
							<button
								type="button"
								onClick={onConfirm}
								className="flex-1 rounded bg-poe-gold/20 border border-poe-gold/40 px-4 py-2 text-poe-gold-light font-medium hover:bg-poe-gold/30 transition-colors"
							>
								Import
							</button>
							<button
								type="button"
								onClick={onCancel}
								className="flex-1 rounded border border-poe-border px-4 py-2 text-poe-text-dim hover:text-poe-text hover:border-poe-border-highlight transition-colors"
							>
								Cancel
							</button>
						</div>
					</>
				) : (
					<>
						<p className="text-poe-red text-sm">
							{error ?? "Invalid import data."}
						</p>
						<button
							type="button"
							onClick={onCancel}
							className="mt-4 rounded border border-poe-border px-4 py-2 text-poe-text-dim hover:text-poe-text"
						>
							Close
						</button>
					</>
				)}
			</div>
		</div>
	);
}
