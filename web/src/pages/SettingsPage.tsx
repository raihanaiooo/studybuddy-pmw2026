import { BusinessPanel } from '../components/settings/BusinessPanel';
import { AuditPanel } from '../components/settings/AuditPanel';
import { useState } from 'react';
import { PageHeader } from '../components/ui/PageHeader';
import { ExportPanel } from '../components/settings/ExportPanel';
import { RulesPanel } from '../components/settings/RulesPanel';
import { ServicesPanel } from '../components/settings/ServicesPanel';
import { TemplatesPanel } from '../components/settings/TemplatesPanel';

const TABS = [
  { key: 'layanan', label: 'Layanan & Harga', Panel: ServicesPanel },
  { key: 'aturan', label: 'Aturan', Panel: RulesPanel },
  { key: 'template', label: 'Template WA', Panel: TemplatesPanel },
  { key: 'bisnis', label: 'Info Bisnis', Panel: BusinessPanel },
  { key: 'log', label: 'Log Aktivitas', Panel: AuditPanel },
  { key: 'ekspor', label: 'Ekspor Data', Panel: ExportPanel },
];

export function SettingsPage() {
  const [tab, setTab] = useState(TABS[0].key);
  const { Panel } = TABS.find((t) => t.key === tab)!;
  return (
    <div className="space-y-6">
      <PageHeader title="Pengaturan" subtitle="Atur layanan, harga, dan hal lain yang dipakai tim." />
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.key} type="button" className="seg" aria-pressed={tab === t.key} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>
      <Panel />
    </div>
  );
}
