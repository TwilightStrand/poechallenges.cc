import { redirect } from "next/navigation";
import { defaultLeague } from "@/data/leagues";
import { leaguePath } from "./league-routes";

export function redirectToDefaultLeague(): never {
	redirect(leaguePath(defaultLeague));
}
