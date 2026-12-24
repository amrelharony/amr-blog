// Where everything in the console is. Used by the menu, the bar on phones and the finder.
import type { IconName } from "@/components/admin/Icon";

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  /** What the finder also answers to. */
  also?: string;
  badge?: "comments" | "health";
  /** Other addresses that belong to this item. */
  owns?: string;
}

export const NAV: { title: string; items: NavItem[] }[] = [
  { title: "", items: [{ href: "/admin", label: "Overview", icon: "overview", also: "dashboard home start" }] },
  {
    title: "Content",
    items: [
      { href: "/admin/articles", label: "Articles", icon: "articles", also: "posts drafts scheduled categories", owns: "/admin/write" },
      { href: "/admin/thoughts", label: "Thoughts", icon: "thoughts", also: "short posts polls" },
    ],
  },
  {
    title: "Readers",
    items: [
      { href: "/admin/comments", label: "Comments", icon: "comments", also: "moderate spam replies", badge: "comments" },
      { href: "/admin/subscribers", label: "Subscribers", icon: "people", also: "emails csv export blocked domains" },
      { href: "/admin/newsletter", label: "Newsletter", icon: "mail", also: "digest bulletin send preview" },
      { href: "/admin/analytics", label: "Analytics", icon: "chart", also: "views visits numbers top tags" },
    ],
  },
  {
    title: "Site",
    items: [
      { href: "/admin/health", label: "Site health", icon: "health", also: "jobs status schedule linkedin keys automatic", badge: "health" },
      { href: "/admin/activity", label: "Activity", icon: "activity", also: "log history changes" },
    ],
  },
];

export const NAV_ITEMS = NAV.flatMap((g) => g.items);

export function isHere(item: NavItem, path: string): boolean {
  if (item.href === "/admin") return path === "/admin";
  return [item.href, item.owns].some((h) => !!h && (path === h || path.startsWith(`${h}/`)));
}
