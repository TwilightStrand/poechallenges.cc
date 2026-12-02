import * as v from "valibot";

// ─── Layer 2: Guide Data ─────────────────────────────────
// Content layer maintained by guide authors.
// Extends challenge data with tips, difficulty, and categorization.
// Lives as markdown files with frontmatter, keyed by challenge ID.

const DifficultySchema = v.picklist([
	"very-easy",
	"easy",
	"normal",
	"hard",
	"very-hard",
]);

const CategorySchema = v.picklist([
	"early-game",
	"league-mechanics",
	"mapping",
	"crafting",
	"bossing",
	"endgame",
	"grind",
]);

const TimeInvestmentSchema = v.picklist([
	"minimal",
	"short",
	"moderate",
	"long",
	"extreme",
]);

const CalculatorBreakdownSchema = v.object({
	label: v.string(),
	divisor: v.pipe(v.number(), v.minValue(1)),
});

// poe.ninja categories confirmed to work with its exchange endpoint, which is
// what the price table reads, and whose ids match the trade site's. Stash-only
// categories (Unique*, Incubator) come back empty there, so a guide naming one
// fails the build instead of rendering an empty table.
const PriceTableCategorySchema = v.picklist([
	"Astrolabe",
	"Currency",
	"DeliriumOrb",
	"Essence",
	"Fossil",
	"Fragment",
	"Oil",
	"Omen",
	"Runegraft",
	"Tattoo",
	"Thread",
]);

const ChallengeGuideSchema = v.object({
	challengeId: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(40)),
	difficulty: DifficultySchema,
	category: v.optional(CategorySchema),
	timeInvestment: v.optional(TimeInvestmentSchema),
	tips: v.string(), // markdown content
	videoUrl: v.optional(v.pipe(v.string(), v.url())),
	calculator: v.optional(v.array(CalculatorBreakdownSchema)),
	// Listed cheapest first, for challenges where any member of a family counts
	// and price is the choice.
	priceTable: v.optional(PriceTableCategorySchema),
});

const LeagueGuideSchema = v.object({
	leagueId: v.string(),
	// GitHub handles of the people who wrote or corrected this guide, rendered
	// as links. Not a free-text credit: it should point at real accounts.
	contributors: v.array(v.string()),
	lastUpdated: v.string(),
	overview: v.string(), // markdown: general league guide intro
	challenges: v.array(ChallengeGuideSchema),
});

export type CalculatorBreakdown = v.InferOutput<
	typeof CalculatorBreakdownSchema
>;
export type Difficulty = v.InferOutput<typeof DifficultySchema>;
export type TimeInvestment = v.InferOutput<typeof TimeInvestmentSchema>;
export type Category = v.InferOutput<typeof CategorySchema>;
export type ChallengeGuide = v.InferOutput<typeof ChallengeGuideSchema>;
export type LeagueGuide = v.InferOutput<typeof LeagueGuideSchema>;

export {
	CalculatorBreakdownSchema,
	CategorySchema,
	ChallengeGuideSchema,
	DifficultySchema,
	LeagueGuideSchema,
	TimeInvestmentSchema,
};
