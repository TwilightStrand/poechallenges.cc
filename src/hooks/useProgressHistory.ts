"use client";

import { useEffect, useState } from "react";
import * as v from "valibot";
import { type ProgressHistory, ProgressHistorySchema } from "@/schemas/history";

interface LoadedHistory {
	leagueId: string;
	history: ProgressHistory;
}

export function useProgressHistory(
	leagueId: string,
	isLoggedIn: boolean,
	savedCompletion: string,
): ProgressHistory | null {
	const [loaded, setLoaded] = useState<LoadedHistory | null>(null);

	// biome-ignore lint/correctness/useExhaustiveDependencies: savedCompletion changes after a save that changed which challenges are complete, and is the refetch trigger
	useEffect(() => {
		if (!isLoggedIn) return;

		const controller = new AbortController();

		fetch(`/api/progress/history?league=${encodeURIComponent(leagueId)}`, {
			signal: controller.signal,
		})
			.then((response) => (response.ok ? response.json() : null))
			.then((data: unknown) => {
				const parsed = v.safeParse(ProgressHistorySchema, data);
				if (parsed.success) setLoaded({ leagueId, history: parsed.output });
			})
			.catch(() => {});

		return () => controller.abort();
	}, [leagueId, isLoggedIn, savedCompletion]);

	if (!isLoggedIn || loaded?.leagueId !== leagueId) return null;
	return loaded.history;
}
