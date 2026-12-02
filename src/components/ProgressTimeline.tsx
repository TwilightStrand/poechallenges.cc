"use client";

import {
	type KeyboardEvent,
	type PointerEvent,
	useEffect,
	useId,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import type { Reward } from "@/schemas";
import type { ProgressHistory } from "@/schemas/history";

interface ProgressTimelineProps {
	history: ProgressHistory;
	totalCount: number;
	rewards: Reward[];
}

const HEIGHT = 168;
const MARGIN = { top: 12, right: 60, bottom: 24, left: 28 };
const MIN_SPAN_MS = 60 * 60 * 1000;

const rewardShortLabel: Record<Reward["type"], string> = {
	armor: "MTX",
	trophy: "Trophy",
};

const shortDate = new Intl.DateTimeFormat(undefined, {
	day: "numeric",
	month: "short",
});

const fullDate = new Intl.DateTimeFormat(undefined, {
	day: "numeric",
	month: "short",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
});

interface PlotPoint {
	time: number;
	count: number;
	x: number;
	y: number;
}

function TimelineChart({
	history,
	totalCount,
	rewards,
}: ProgressTimelineProps) {
	const wrapperRef = useRef<HTMLDivElement>(null);
	const [width, setWidth] = useState(0);
	const [active, setActive] = useState<number | null>(null);
	const [steppedByKey, setSteppedByKey] = useState(false);
	const tableId = useId();
	const tooltipRef = useRef<HTMLDivElement>(null);
	const [tooltipWidth, setTooltipWidth] = useState(0);

	useEffect(() => {
		const element = wrapperRef.current;
		if (!element) return;
		const measure = () => setWidth(element.clientWidth);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, []);

	const innerWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
	const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom;

	const plot = useMemo(() => {
		const times = history.series.map((p) => Date.parse(p.at));
		const start = times[0] ?? 0;
		const lastSync = history.lastSnapshotAt
			? Date.parse(history.lastSnapshotAt)
			: start;
		const end = Math.max(lastSync, start + MIN_SPAN_MS);
		const xOf = (t: number) =>
			MARGIN.left + ((t - start) / (end - start)) * innerWidth;
		const yOf = (count: number) =>
			MARGIN.top + innerHeight - (count / totalCount) * innerHeight;

		const points: PlotPoint[] = history.series.map((p, i) => ({
			time: times[i] ?? start,
			count: p.completedCount,
			x: xOf(times[i] ?? start),
			y: yOf(p.completedCount),
		}));

		let line = "";
		for (const [i, p] of points.entries()) {
			line += i === 0 ? `M${p.x},${p.y}` : `H${p.x}V${p.y}`;
		}
		const endX = xOf(lastSync);
		line += `H${endX}`;
		const baseline = yOf(0);
		const first = points[0];
		const area = first ? `${line}V${baseline}H${first.x}Z` : "";

		return { points, line, area, start, end, endX, yOf };
	}, [history, innerWidth, innerHeight, totalCount]);

	const lastPoint = plot.points.at(-1);
	const activePoint = active === null ? null : plot.points[active];

	function nearestIndex(x: number) {
		let best = 0;
		let bestDistance = Number.POSITIVE_INFINITY;
		for (const [i, p] of plot.points.entries()) {
			const distance = Math.abs(p.x - x);
			if (distance < bestDistance) {
				best = i;
				bestDistance = distance;
			}
		}
		return best;
	}

	function handlePointerMove(event: PointerEvent<SVGSVGElement>) {
		const box = event.currentTarget.getBoundingClientRect();
		setSteppedByKey(false);
		setActive(nearestIndex(event.clientX - box.left));
	}

	function handleKeyDown(event: KeyboardEvent<SVGSVGElement>) {
		const lastIndex = plot.points.length - 1;
		setSteppedByKey(true);
		if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
			event.preventDefault();
			const step = event.key === "ArrowRight" ? 1 : -1;
			setActive((current) =>
				Math.min(lastIndex, Math.max(0, (current ?? lastIndex) + step)),
			);
		} else if (event.key === "Home") {
			event.preventDefault();
			setActive(0);
		} else if (event.key === "End") {
			event.preventDefault();
			setActive(lastIndex);
		} else if (event.key === "Escape") {
			setActive(null);
		}
	}

	useLayoutEffect(() => {
		if (active === null) return;
		setTooltipWidth(tooltipRef.current?.offsetWidth ?? 0);
	}, [active]);

	const tooltipLeft = activePoint
		? Math.min(
				Math.max(activePoint.x - tooltipWidth / 2, 0),
				Math.max(0, width - tooltipWidth),
			)
		: 0;

	const announcement =
		activePoint && steppedByKey
			? `${activePoint.count} of ${totalCount} completed, synced ${fullDate.format(activePoint.time)}`
			: "";

	return (
		<div ref={wrapperRef} className="relative mt-3">
			{width > 0 && (
				<svg
					width={width}
					height={HEIGHT}
					className="block touch-pan-y outline-none focus-visible:ring-1 focus-visible:ring-poe-gold-dim rounded-sm"
					role="img"
					aria-label={`Challenges completed over time, from ${history.series[0]?.completedCount ?? 0} to ${lastPoint?.count ?? 0} of ${totalCount}. Use the arrow keys to step through changes.`}
					aria-describedby={tableId}
					// biome-ignore lint/a11y/noNoninteractiveTabindex: the chart is keyboard-steppable with the arrow keys, so it must take focus
					tabIndex={0}
					onPointerMove={handlePointerMove}
					onPointerDown={handlePointerMove}
					onPointerLeave={() => setActive(null)}
					onKeyDown={handleKeyDown}
					onBlur={() => setActive(null)}
				>
					<line
						x1={MARGIN.left}
						x2={MARGIN.left + innerWidth}
						y1={plot.yOf(0)}
						y2={plot.yOf(0)}
						className="stroke-poe-border"
						strokeWidth={1}
					/>
					<line
						x1={MARGIN.left}
						x2={MARGIN.left + innerWidth}
						y1={plot.yOf(totalCount)}
						y2={plot.yOf(totalCount)}
						className="stroke-poe-border-subtle"
						strokeWidth={1}
					/>
					<text
						x={MARGIN.left - 6}
						y={plot.yOf(0)}
						textAnchor="end"
						dominantBaseline="middle"
						className="fill-poe-text-dim text-[10px] tabular-nums"
					>
						0
					</text>
					<text
						x={MARGIN.left - 6}
						y={plot.yOf(totalCount)}
						textAnchor="end"
						dominantBaseline="middle"
						className="fill-poe-text-dim text-[10px] tabular-nums"
					>
						{totalCount}
					</text>

					{rewards.map((reward) => {
						const y = plot.yOf(reward.at);
						const reached = (lastPoint?.count ?? 0) >= reward.at;
						return (
							<g key={reward.at}>
								<line
									x1={MARGIN.left}
									x2={MARGIN.left + innerWidth}
									y1={y}
									y2={y}
									className="stroke-poe-border-subtle"
									strokeWidth={1}
								/>
								<text
									x={MARGIN.left + innerWidth + 6}
									y={y}
									dominantBaseline="middle"
									className={`text-[10px] tabular-nums ${reached ? "fill-poe-gold-light" : "fill-poe-text-dim"}`}
								>
									{reward.at} {rewardShortLabel[reward.type]}
								</text>
							</g>
						);
					})}

					<path d={plot.area} className="fill-poe-gold" fillOpacity={0.1} />
					<path
						d={plot.line}
						fill="none"
						className="stroke-poe-gold"
						strokeWidth={2}
						strokeLinejoin="round"
						strokeLinecap="round"
					/>

					{lastPoint && (
						<circle
							cx={plot.endX}
							cy={lastPoint.y}
							r={4}
							className="fill-poe-gold stroke-poe-bg-darkest"
							strokeWidth={2}
						/>
					)}

					{activePoint && (
						<g pointerEvents="none">
							<line
								x1={activePoint.x}
								x2={activePoint.x}
								y1={MARGIN.top}
								y2={MARGIN.top + innerHeight}
								className="stroke-poe-text-dim"
								strokeWidth={1}
							/>
							<circle
								cx={activePoint.x}
								cy={activePoint.y}
								r={4}
								className="fill-poe-gold stroke-poe-bg-darkest"
								strokeWidth={2}
							/>
						</g>
					)}

					<text
						x={MARGIN.left}
						y={HEIGHT - 6}
						className="fill-poe-text-dim text-[10px]"
					>
						{shortDate.format(plot.start)}
					</text>
					<text
						x={plot.endX}
						y={HEIGHT - 6}
						textAnchor="end"
						className="fill-poe-text-dim text-[10px]"
					>
						{shortDate.format(plot.end)}
					</text>
				</svg>
			)}

			{activePoint && (
				<div
					ref={tooltipRef}
					aria-hidden="true"
					className="pointer-events-none absolute top-0 -translate-y-full whitespace-nowrap rounded border border-poe-border bg-poe-bg-darkest px-2 py-1 text-xs shadow-lg"
					style={{ left: tooltipLeft }}
				>
					<div className="text-poe-text-bright font-semibold tabular-nums">
						{activePoint.count} / {totalCount}
					</div>
					<div className="text-poe-text-dim">
						synced {fullDate.format(activePoint.time)}
					</div>
				</div>
			)}

			<div className="sr-only" aria-live="polite" aria-atomic="true">
				{announcement}
			</div>

			<table id={tableId} className="sr-only">
				<caption>Completed challenges at each saved change</caption>
				<thead>
					<tr>
						<th scope="col">Synced</th>
						<th scope="col">Completed</th>
					</tr>
				</thead>
				<tbody>
					{plot.points.map((p) => (
						<tr key={`${p.time}-${p.count}`}>
							<td>{fullDate.format(p.time)}</td>
							<td>{p.count}</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

export function ProgressTimeline({
	history,
	totalCount,
	rewards,
}: ProgressTimelineProps) {
	const [open, setOpen] = useState(false);
	const enoughData = history.snapshotCount >= 2;

	return (
		<details
			className="mt-3 group"
			open={open}
			onToggle={(event) => setOpen(event.currentTarget.open)}
		>
			<summary className="flex cursor-pointer select-none items-center gap-2 text-xs text-poe-text-dim hover:text-poe-gold-light list-none [&::-webkit-details-marker]:hidden">
				<svg
					aria-hidden="true"
					viewBox="0 0 12 12"
					className="h-2.5 w-2.5 transition-transform group-open:rotate-90"
					fill="currentColor"
				>
					<path d="M4 2l5 4-5 4z" />
				</svg>
				<span className="font-heading tracking-widest uppercase">
					Progress over time
				</span>
			</summary>

			{open &&
				(enoughData ? (
					<>
						<TimelineChart
							history={history}
							totalCount={totalCount}
							rewards={rewards}
						/>
						<p className="mt-1 text-[11px] text-poe-text-dim">
							Each point is a save or bookmarklet sync, so dates are only as
							precise as how often you sync.
							{history.truncated &&
								" Only your earliest saves are shown; later ones were left out."}
						</p>
					</>
				) : (
					<p className="mt-2 text-xs text-poe-text-dim">
						The graph needs at least two saves for this league. It fills in as
						you tick challenges or sync with the bookmarklet.
					</p>
				))}
		</details>
	);
}
