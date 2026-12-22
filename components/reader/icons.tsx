const paths = {
  list: "M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1",
  listen: "M4 15v-3a8 8 0 0 1 16 0v3M4 14h3v6H5a1 1 0 0 1-1-1zm16 0h-3v6h2a1 1 0 0 0 1-1z",
  play: "M7 4.5v15l12-7.5z",
  pause: "M8 5v14M16 5v14",
  back: "M18 6v12l-9-6zM6 6v12",
  next: "M6 6v12l9-6zM18 6v12",
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  walk: "M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5M10 8.5v7l6-3.5z",
  close: "M6 6l12 12M6 18 18 6",
  pen: "M4 20l1-5L16 4l4 4L9 19zM13 7l4 4",
  note: "M5 4h14v11l-5 5H5zM14 20v-5h5M8 9h8M8 13h4",
  copy: "M9 9h11v12H9zM5 15H3V3h11v2",
  image: "M4 4h16v16H4zM4 16l5-5 4 4 2-2 5 5M15 9h.1",
  ask: "M4 5h16v11h-8l-5 4v-4H4zM8 9h8M8 12h5",
  bin: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5",
  check: "M5 12.5l4.5 4.5L19 7",
  link: "M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1",
  save: "M12 3v12m-5-5 5 5 5-5M4 20h16",
  share: "M12 15V3M8 7l4-4 4 4M5 11v9h14v-9",
};
export type IconName = keyof typeof paths;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const solid = name === "play";
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={solid ? "currentColor" : "none"}
      stroke="currentColor" strokeWidth={name === "pause" ? 3 : 1.8} strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
