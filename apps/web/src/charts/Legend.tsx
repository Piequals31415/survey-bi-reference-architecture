export function Legend({
  items,
}: {
  items: { key: string; label: string; color: string; dashed?: boolean }[];
}) {
  return (
    <ul className="legend">
      {items.map((i) => (
        <li key={i.key}>
          <i
            className={`swatch${i.dashed ? ' swatch--dashed' : ''}`}
            style={{ background: i.color }}
          />
          {i.label}
        </li>
      ))}
    </ul>
  );
}
