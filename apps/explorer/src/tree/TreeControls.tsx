import type { CatalogClass } from '@poe2-toolkit/tree-core';
import { ascendanciesOf } from '../data/classes';
import { RenderField } from '../shell/SheetBar';
import { Field } from '../ui/Field';
import { Select } from '../ui/Select';
import { Switch } from '../ui/Switch';

export interface TreeControlsProps {
  /** tree-extractor's class catalog: the pickers follow the data, a new class or ascendancy needs no edit here. */
  classes: readonly CatalogClass[];
  classId: number;
  ascendId: string | undefined;
  art: boolean;
  artReady: boolean;
  ids: boolean;
  onClass: (classId: number) => void;
  onAscendancy: (ascendId: string | undefined) => void;
  onArt: (art: boolean) => void;
  onIds: (ids: boolean) => void;
}

/** The tree sheet's own controls: which tree it draws, and how. */
export function TreeControls(props: TreeControlsProps) {
  return (
    <>
      <Field label="Class">
        {(id) => (
          <Select
            value={String(props.classId)}
            options={props.classes.map((cls) => ({ value: String(cls.id), label: cls.name }))}
            onChange={(value) => props.onClass(Number(value))}
            labelledBy={id}
          />
        )}
      </Field>
      <Field label="Ascendancy">
        {(id) => (
          <Select
            value={props.ascendId ?? ''}
            options={[
              { value: '', label: 'none' },
              ...ascendanciesOf(props.classes, props.classId).map((asc) => ({ value: asc.id, label: asc.name })),
            ]}
            onChange={(value) => props.onAscendancy(value || undefined)}
            labelledBy={id}
          />
        )}
      </Field>
      <RenderField art={props.art} artReady={props.artReady} onArt={props.onArt} />
      <Field label="Node ids">{(id) => <Switch checked={props.ids} onChange={props.onIds} labelledBy={id} />}</Field>
    </>
  );
}
