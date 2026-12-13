import type { ReactNode } from 'react';
import { Numbered } from './Numbered';

export interface Tab<K extends string> {
  key: K;
  label: string;
  /** Shown in front of the label, as on the sheet tabs. */
  number: string;
}

export function Tabs<K extends string>({
  tabs,
  active,
  onChange,
  children,
}: {
  tabs: readonly Tab<K>[];
  active: K;
  onChange: (key: K) => void;
  children: ReactNode;
}) {
  return (
    <div className="ui-tabs">
      <div role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={tab.key === active}
            onClick={() => onChange(tab.key)}
          >
            <Numbered number={tab.number}>{tab.label}</Numbered>
          </button>
        ))}
      </div>
      <div role="tabpanel">{children}</div>
    </div>
  );
}
