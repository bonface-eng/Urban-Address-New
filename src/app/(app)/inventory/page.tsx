import { Package } from 'lucide-react';
import { DisconnectedModulePage } from '@/components/ui/disconnected-module';

export default function InventoryPage() {
  return (
    <DisconnectedModulePage
      eyebrow="Inventory & Service"
      title="Inventory"
      description="Live inventory and service record listings sourced from Supabase have been removed from the active frontend."
      icon={Package}
      removedSummary="Automatic loading of live Supabase inventory products, stock levels, cost prices, margins, and service listings has been removed."
      quickLinks={[
        { label: 'Car Wash POS', description: 'Access vehicle and carpet service checkout.', href: '/pos/carwash' },
        { label: 'Retail Shop POS', description: 'Create retail receipts without live Supabase inventory.', href: '/pos/store' },
        { label: 'Kitchen Board', description: 'Open active kitchen preparation orders.', href: '/kds' },
      ]}
    />
  );
}
