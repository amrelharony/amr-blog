"use client";
import { useTransition } from "react";
import { useConsole } from "@/components/admin/Console";
import { Button } from "@/components/admin/kit";
import { activityQueryString, type ActivityFilters } from "@/lib/queries/activity";
import { saveFile } from "../analytics/saveFile";

/** Saves everything the filters let through, not only the page that is shown. */
export default function Download({ filters }: { filters: ActivityFilters }) {
  const { toast } = useConsole();
  const [busy, start] = useTransition();
  const save = () => start(async () => {
    try {
      const head = await saveFile(`/api/admin/activity/export${activityQueryString(filters, 1)}`, "activity.csv");
      if (head.get("X-Export-Truncated") === "1") toast("Downloaded the newest part. The log is too long for one file: choose fewer days to get the rest.", "warn");
      else toast("Activity downloaded.");
    } catch (e) {
      toast(`Could not download the activity: ${e instanceof Error ? e.message : "something went wrong"}.`, "bad", { label: "Try again", run: save });
    }
  });
  return <Button icon="download" busy={busy} onClick={save}>Download as CSV</Button>;
}
