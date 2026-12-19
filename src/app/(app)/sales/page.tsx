import { ClipboardList } from 'lucide-react';
import { DisconnectedModulePage } from '@/components/ui/disconnected-module';

export default function SalesPage() {
  return (
    <DisconnectedModulePage
      eyebrow="Sales & Finance"
      title="Sales History"
      description="Live sales transaction listings sourced from Supabase orders have been removed from the active frontend."
      icon={ClipboardList}
      removedSummary="This page no longer executes queries against the Supabase orders table or renders historical live transaction rows in the active application."
      quickLinks={[
        { label: 'Lounge POS', description: 'Issue sales & reprint recent session receipts.', href: '/pos/lounge' },
        { label: 'Car Wash POS', description: 'Process car wash & carpet jobs with thermal receipts.', href: '/pos/carwash' },
        { label: 'Retail Shop POS', description: 'Generate & print retail receipts locally.', href: '/pos/store' },
      ]}
    />
  );
}
