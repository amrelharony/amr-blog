import TrendingList from "./TrendingList";
import { getTrendingArticles } from "@/lib/queries/trending";

// Server-rendered "most read lately" list (homepage / archive).
// Renders nothing until the view-rollup migration is live and there are at
// least `minItems` articles with recent views — no layout ever depends on it.
export default async function TrendingStrip({
  days = 7,
  count = 5,
  title = "TRENDING THIS WEEK",
  minItems = 3,
}: {
  days?: number;
  count?: number;
  title?: string;
  minItems?: number;
}) {
  const items = await getTrendingArticles(days, count);
  if (items.length < minItems) return null;

  return <TrendingList items={items} title={title} />;
}
