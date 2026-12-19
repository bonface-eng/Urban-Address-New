import { Receipt } from 'lucide-react';
import { DisconnectedModulePage } from '@/components/ui/disconnected-module';

export default function FinancePage() {
  return (
    <DisconnectedModulePage
      eyebrow="Sales & Finance"
      title="Finance"
      description="Live financial summaries calculated from Supabase orders and expense records have been removed from the active frontend."
      icon={Receipt}
      removedSummary="Automatic revenue, payment-method, department, and expense queries to Supabase orders and expenses have been disconnected."
      quickLinks={[
        { label: 'Staff Payroll', description: 'Open the restored role-restricted payroll module.', href: '/payroll' },
        { label: 'Attendant Commissions', description: 'Review commission rules & reconciliation.', href: '/commissions' },
        { label: 'Dashboard', description: 'Return to the main operations hub.', href: '/dashboard' },
      ]}
    />
  );
}
