import type { Metadata } from "next";

export const SITE_NAME = "Path of Exile Challenge Tracker";
export const SITE_URL = "https://poechallenges.cc";

const SHARE_IMAGE = {
	url: "/opengraph-image",
	width: 1200,
	height: 630,
	alt: SITE_NAME,
};

export function subpageMetadata(page: {
	title: string;
	description: string;
	path: string;
}): Metadata {
	const fullTitle = `${page.title} · ${SITE_NAME}`;
	return {
		title: page.title,
		description: page.description,
		alternates: { canonical: page.path },
		openGraph: {
			title: fullTitle,
			description: page.description,
			url: page.path,
			siteName: SITE_NAME,
			type: "website",
			locale: "en_US",
			images: [SHARE_IMAGE],
		},
		twitter: {
			card: "summary_large_image",
			title: fullTitle,
			description: page.description,
			images: [SHARE_IMAGE],
		},
	};
}
