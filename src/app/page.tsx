import { permanentRedirect } from "next/navigation";
import { defaultLeague } from "@/data/leagues";
import { leaguePath } from "@/lib/league-routes";

export default function HomePage() {
	permanentRedirect(leaguePath(defaultLeague));
}
