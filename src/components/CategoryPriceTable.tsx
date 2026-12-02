"use client";

import { useEffect, useState } from "react";
import { type CategoryPrice, fetchCategoryPrices } from "@/lib/price-lookup";
import { buildExchangeUrl } from "@/lib/trade-links";

interface CategoryPriceTableProps {
	league: string;
	category: string;
	// Items still needed. Pricing them all at the cheapest row is the cost to
	// finish when any member of the category counts.
	remaining?: number;
}

function formatChaos(chaos: number) {
	return chaos < 10 ? chaos.toFixed(2) : Math.round(chaos).toLocaleString();
}

export function CategoryPriceTable({
	league,
	category,
	remaining,
}: CategoryPriceTableProps) {
	const [rows, setRows] = useState<CategoryPrice[] | null>(null);

	useEffect(() => {
		let cancelled = false;
		setRows(null);
		fetchCategoryPrices(league, category).then((result) => {
			if (!cancelled) setRows(result);
		});
		return () => {
			cancelled = true;
		};
	}, [league, category]);

	if (rows === null) {
		return <p className="text-xs text-poe-text-dim">Fetching prices...</p>;
	}
	if (rows.length === 0) {
		return (
			<p className="text-xs text-poe-text-dim">
				Prices unavailable from poe.ninja right now.
			</p>
		);
	}

	const cheapest = rows[0];

	return (
		<div className="rounded border border-poe-border bg-poe-bg-panel px-3 py-2">
			{cheapest && remaining !== undefined && remaining > 0 && (
				<p className="text-xs text-poe-gold-light mb-2">
					Cheapest finish: {remaining.toLocaleString()} × {cheapest.name} ≈{" "}
					<span className="font-semibold text-poe-gold-bright">
						{Math.round(remaining * cheapest.chaos).toLocaleString()} chaos
					</span>
				</p>
			)}
			<table className="w-full text-xs">
				<thead>
					<tr className="text-poe-text-dim">
						<th className="text-left font-normal pb-1">Item</th>
						<th className="text-right font-normal pb-1">Chaos each</th>
					</tr>
				</thead>
				<tbody>
					{rows.map((row) => (
						<tr key={row.tradeId ?? row.name}>
							<td className="py-0.5">
								{row.tradeId ? (
									<a
										href={buildExchangeUrl(league, row.tradeId)}
										target="_blank"
										rel="noopener noreferrer"
										className="text-poe-gold hover:text-poe-gold-bright"
									>
										{row.name}
									</a>
								) : (
									<span className="text-poe-text">{row.name}</span>
								)}
							</td>
							<td className="py-0.5 text-right text-poe-text">
								{formatChaos(row.chaos)}
							</td>
						</tr>
					))}
				</tbody>
			</table>
			<p className="mt-1 text-[10px] text-poe-text-dim">
				poe.ninja prices, refreshed every 5 minutes
			</p>
		</div>
	);
}
