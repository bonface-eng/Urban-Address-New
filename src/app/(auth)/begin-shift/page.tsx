import { redirect } from 'next/navigation';
import { getServerVerifiedUser } from '@/lib/server-permissions';
import { ShiftExperience } from '@/components/auth/shift-experience';

export const dynamic = 'force-dynamic';

export default async function BeginShiftPage() {
  const verified = await getServerVerifiedUser();
  if (!verified) redirect('/login?next=/begin-shift');

  return (
    <ShiftExperience
      profile={{
        id: verified.id,
        email: verified.email,
        displayName: verified.displayName,
        role: String(verified.subject.role || 'STAFF'),
      }}
    />
  );
}
