// Scrolling announcement bar (_sections/announcement.html). Text comes from admin settings.
export default function Announcement({ items }: { items: string[] }) {
  const list = items.length ? items : ["Pure • Divine • Natural"];
  // each strip repeats the list twice, and the strip itself is rendered twice → seamless loop
  const strip = [...list, ...list];
  const Strip = ({ hidden }: { hidden?: boolean }) => (
    <span className="ann-i" aria-hidden={hidden}>
      {strip.map((t, i) => (
        <span key={i}>
          {i > 0 && <><span className="ann-d">♦</span>{" "}</>}
          {t.toUpperCase()}{" "}
        </span>
      ))}
    </span>
  );
  return (
    <div className="ann">
      <div className="ann-t">
        <Strip />
        <Strip hidden />
      </div>
    </div>
  );
}
