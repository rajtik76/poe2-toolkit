import type { CatalogClass } from '@poe2-toolkit/tree-core';
import { ascendanciesOf } from '../data/classes';
import { BarCell, RenderField, SheetBar } from '../shell/SheetBar';
import { Field } from '../ui/Field';
import { Select } from '../ui/Select';
import { Switch } from '../ui/Switch';

export interface TopBarProps {
  /** tree-extractor's class catalog: the pickers follow the data, a new class or ascendancy needs no edit here. */
  classes: readonly CatalogClass[];
  classId: number;
  ascendId: string | undefined;
  nodeCount: number;
  art: boolean;
  artReady: boolean;
  ids: boolean;
  onClass: (classId: number) => void;
  onAscendancy: (ascendId: string | undefined) => void;
  onArt: (art: boolean) => void;
  onIds: (ids: boolean) => void;
}

export function TopBar(props: TopBarProps) {

  return (
    <SheetBar sheet="tree" stats={`${props.nodeCount} nodes`}>
      <BarCell>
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
      </BarCell>
      <BarCell>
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
      </BarCell>
      <RenderField art={props.art} artReady={props.artReady} onArt={props.onArt} />
      <BarCell>
        <Field label="Node ids">{(id) => <Switch checked={props.ids} onChange={props.onIds} labelledBy={id} />}</Field>
      </BarCell>
    </SheetBar>
  );
}
