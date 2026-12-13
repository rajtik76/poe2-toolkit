import { JsonView } from './JsonView';

/** A value under a stage's main one: what it is, then its JSON. */
export function CaptionedJson({ caption, value }: { caption: string; value: unknown }) {
  return (
    <>
      <p className="caption">{caption}</p>
      <JsonView value={value} />
    </>
  );
}
