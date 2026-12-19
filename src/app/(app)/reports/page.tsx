import { BarChart3 } from 'lucide-react';
import { DisconnectedModulePage } from '@/components/ui/disconnected-module';

export default function ReportsPage() {
  return (
    <DisconnectedModulePage
      eyebrow="Sales & Finance"
      title="Business Reports"
      description="Date-filtered performance charts and CSV exports calculated from real Supabase transactions have been removed from the active frontend."
      icon={BarChart3}
      removedSummary="This module no longer queries historical orders from Supabase or computes date-range performance charts on the client."
      quickLinks={[
        { label: 'Staff Payroll', description: 'Inspect payroll summaries and period totals.', href: '/payroll' },
        { label: 'Attendant Commissions', description: 'Run rule-based commission calculations.', href: '/commissions' },
        { label: 'Branches & Locations', description: 'Manage business branch records.', href: '/branches' },
      ]}
    />
  );
}
