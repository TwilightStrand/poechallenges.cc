import { redirectToDefaultLeague } from "@/lib/default-league-redirect";

export const dynamic = "force-dynamic";

export default function HomePage() {
	redirectToDefaultLeague();
}
