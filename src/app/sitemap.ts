import type { MetadataRoute } from "next";
import { defaultLeague, leaguesNewestFirst } from "@/data/leagues";
import { leaguePath } from "@/lib/league-routes";
import { SITE_URL } from "@/lib/site-metadata";

export default function sitemap(): MetadataRoute.Sitemap {
	const leagueEntries: MetadataRoute.Sitemap = leaguesNewestFirst().map(
		(league) =>
			league.id === defaultLeague.id
				? {
						url: `${SITE_URL}${leaguePath(league)}`,
						lastModified: new Date(),
						changeFrequency: "weekly",
						priority: 1,
					}
				: {
						url: `${SITE_URL}${leaguePath(league)}`,
						changeFrequency: "yearly",
						priority: 0.6,
					},
	);

	return [
		...leagueEntries,
		{
			url: `${SITE_URL}/about`,
			changeFrequency: "monthly",
			priority: 0.5,
		},
		{
			url: `${SITE_URL}/stats`,
			changeFrequency: "daily",
			priority: 0.3,
		},
	];
}
