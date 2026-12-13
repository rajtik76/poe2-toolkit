import type { ClassDef } from '@poe2-toolkit/tree-core';
import { SHEETS } from '../shell/SheetNav';
import { Field } from '../ui/Field';
import { Label } from '../ui/Label';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Select } from '../ui/Select';
import { Switch } from '../ui/Switch';

export interface TopBarProps {
  classes: readonly ClassDef[];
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
  const active = props.classes.find((cls) => cls.id === props.classId);
  const art = props.art && props.artReady;

  return (
    <header className="top-bar">
      <div className="cell">
        <Label>
          Sheet {SHEETS[0].number} / {String(SHEETS.length).padStart(2, '0')}
        </Label>
        <h1>Passive tree</h1>
      </div>
      <div className="cell">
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
      </div>
      <div className="cell">
        <Field label="Ascendancy">
          {(id) => (
            <Select
              value={props.ascendId ?? ''}
              options={[
                { value: '', label: 'none' },
                ...(active?.ascendancies ?? []).map((asc) => ({ value: asc.id, label: asc.name })),
              ]}
              onChange={(value) => props.onAscendancy(value || undefined)}
              labelledBy={id}
            />
          )}
        </Field>
      </div>
      <div className="cell">
        <Field label="Render">
          {(id) => (
            <SegmentedControl
              value={art ? 'art' : 'vector'}
              segments={[
                { value: 'art', label: 'Art', ...(!props.artReady && { unavailable: 'Atlases not loaded' }) },
                { value: 'vector', label: 'Vector' },
              ]}
              onChange={(value) => props.onArt(value === 'art')}
              labelledBy={id}
            />
          )}
        </Field>
      </div>
      <div className="cell">
        <Field label="Node ids">{(id) => <Switch checked={props.ids} onChange={props.onIds} labelledBy={id} />}</Field>
      </div>
      <div className="cell stats">
        <Label>{props.nodeCount} nodes</Label>
      </div>
    </header>
  );
}
