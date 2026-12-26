export type LinkedInReport = {
  ok: boolean;
  checkOnly: boolean;
  dueThoughts: number;
  dueArticles: number;
  posted: number;
  failed: number;
  skipped: number;
  uncertain: number;
  refreshed: boolean;
};

export class LinkedInRunError extends Error {
  constructor(message: string, report: LinkedInReport);
  readonly report: LinkedInReport;
}

export function runLinkedIn(
  env: Record<string, string | undefined>,
  options: { checkOnly: boolean },
): Promise<LinkedInReport>;
