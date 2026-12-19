import { Users } from 'lucide-react';
import { DisconnectedModulePage } from '@/components/ui/disconnected-module';

export default function StaffPage() {
  return (
    <DisconnectedModulePage
      eyebrow="People"
      title="Staff Directory"
      description="Live staff account listings sourced automatically from Supabase profiles have been removed from the active frontend."
      icon={Users}
      removedSummary="This page no longer automatically fetches or lists staff records from the Supabase profiles table."
      quickLinks={[
        { label: 'Access Matrix', description: 'Manage roles, feature overrides, approvals & suspensions.', href: '/access-matrix' },
        { label: 'Staff Payroll', description: 'Open role-restricted payroll management.', href: '/payroll' },
        { label: 'Profile Settings', description: 'View and manage your own profile & PIN.', href: '/settings' },
      ]}
    />
  );
}
