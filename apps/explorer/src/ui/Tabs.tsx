import { Tab as HeadlessTab, TabGroup, TabList, TabPanel, TabPanels } from '@headlessui/react';
import type { ReactNode } from 'react';
import { Numbered } from './Numbered';

export interface Tab<K extends string> {
  key: K;
  label: string;
  /** Shown in front of the label, as on the sheet tabs. */
  number: string;
}

/** Tabs over one panel, Headless UI's TabGroup: the arrows move between them. `children` is the active tab's content. */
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
    <TabGroup className="ui-tabs" selectedIndex={tabs.findIndex((tab) => tab.key === active)} onChange={(index) => onChange(tabs[index]!.key)}>
      <TabList>
        {tabs.map((tab) => (
          <HeadlessTab key={tab.key}>
            <Numbered number={tab.number}>{tab.label}</Numbered>
          </HeadlessTab>
        ))}
      </TabList>
      <TabPanels>
        {tabs.map((tab) => (
          <TabPanel key={tab.key}>{tab.key === active && children}</TabPanel>
        ))}
      </TabPanels>
    </TabGroup>
  );
}
