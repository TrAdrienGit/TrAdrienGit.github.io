/** The sorting done by main.cpp: which file each entry of the public export goes to, if any. */

export interface Entry {
  source: 'ExportWeapons' | 'ExportWarframes' | 'ExportUpgrades' | 'ExportModSet' | 'ExportRelicArcane';
  uniqueName: string;
  name?: string;
  productCategory?: string;
  type?: string;
  relicRewards?: boolean;
  levelStats?: boolean;
}

/** clean_string_symbols(): removes quotes and angle brackets from a file name. */
export const cleanName = (name: string) => name.replace(/["<>]/g, '');

export function destination(entry: Entry): string | null {
  const name = cleanName(entry.name ?? '');
  switch (entry.source) {
    case 'ExportWeapons':
      return entry.productCategory ? `data/json/weapons/${entry.productCategory}/${name}.json` : null;
    case 'ExportWarframes':
      return entry.productCategory ? `data/json/warframes/${entry.productCategory}/${name}.json` : null;
    case 'ExportUpgrades':
      return entry.type ? `data/json/upgrades/${entry.type}/${name}.json` : null;
    case 'ExportModSet':
      return `data/json/upgrades/modSets/${entry.uniqueName.split('/').at(-1)}.json`;
    case 'ExportRelicArcane':
      return !entry.relicRewards && entry.levelStats ? `data/json/arcanes/${name}.json` : null;
  }
}
