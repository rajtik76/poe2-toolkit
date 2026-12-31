import { Tab as HeadlessTab, TabGroup, TabList, TabPanel, TabPanels } from '@headlessui/react';
import type { ReactNode } from 'react';

export interface Tab<K extends string> {
  key: K;
  label: string;
}

/**
 * Tabs over one panel, Headless UI's TabGroup: the arrows move between them. `children` is the active tab's content.
 * `nested` is the look of a second level, inside a tab.
 */
export function Tabs<K extends string>({
  tabs,
  active,
  onChange,
  nested = false,
  children,
}: {
  tabs: readonly Tab<K>[];
  active: K;
  onChange: (key: K) => void;
  nested?: boolean;
  children: ReactNode;
}) {
  return (
    <TabGroup className={nested ? 'ui-subtabs' : 'ui-tabs'} selectedIndex={tabs.findIndex((tab) => tab.key === active)} onChange={(index) => onChange(tabs[index]!.key)}>
      <TabList>
        {tabs.map((tab) => (
          <HeadlessTab key={tab.key}>{tab.label}</HeadlessTab>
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
