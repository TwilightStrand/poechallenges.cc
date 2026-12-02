import type { Metadata } from "next";
import { Cinzel, Inter } from "next/font/google";
import { defaultLeagueId, leagues } from "@/data/leagues";
import { SITE_NAME, SITE_URL } from "@/lib/site-metadata";
import "./globals.css";

const cinzel = Cinzel({
	subsets: ["latin"],
	variable: "--font-cinzel",
	display: "swap",
});

const inter = Inter({
	subsets: ["latin"],
	variable: "--font-inter",
	display: "swap",
});

const currentLeague = leagues[defaultLeagueId];
const DESCRIPTION = `Track your Path of Exile ${currentLeague?.name ?? "league"} challenges: every subtask, guide tips, live poe.ninja prices and instant-buyout trade links. Import your progress from your pathofexile.com challenge page.`;

export const metadata: Metadata = {
	title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
	description: DESCRIPTION,
	alternates: { canonical: "/" },
	openGraph: {
		title: SITE_NAME,
		description: DESCRIPTION,
		url: SITE_URL,
		siteName: SITE_NAME,
		type: "website",
		locale: "en_US",
	},
	twitter: {
		card: "summary_large_image",
		title: SITE_NAME,
		description: DESCRIPTION,
	},
	metadataBase: new URL(SITE_URL),
};

const structuredData = {
	"@context": "https://schema.org",
	"@type": "WebApplication",
	name: SITE_NAME,
	url: SITE_URL,
	description: DESCRIPTION,
	applicationCategory: "GameApplication",
	operatingSystem: "Any",
	offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

export default function RootLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<html lang="en" className={`${cinzel.variable} ${inter.variable}`}>
			<body className="min-h-screen antialiased">
				<script
					type="application/ld+json"
					// biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD from a constant, no user input
					dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
				/>
				{children}
			</body>
		</html>
	);
}
