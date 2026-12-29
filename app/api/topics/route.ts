import { topicDirectory } from "@/lib/archive";
import { getAllPublishedTagRows } from "@/lib/queries/articles";

export const dynamic = "force-static";
export const revalidate = 3600;

export async function GET() {
  return Response.json(topicDirectory(await getAllPublishedTagRows()));
}
