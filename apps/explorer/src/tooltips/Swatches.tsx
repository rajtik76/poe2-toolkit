/** Colours as chips, each with its markup tag and value. */
export function Swatches({ caption, colours }: { caption: string; colours: Readonly<Record<string, string>> }) {
  return (
    <>
      <p className="caption">{caption}</p>
      <ul className="swatches">
        {Object.entries(colours).map(([tag, value]) => (
          <li key={tag}>
            <span className="swatch" style={{ background: value }} />
            <span className="tag">{tag}</span>
            <span className="value">{value}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
