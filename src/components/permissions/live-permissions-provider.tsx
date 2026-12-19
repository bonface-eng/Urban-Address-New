'use client';

import { createContext, useContext, useMemo } from 'react';
import type { FeatureKey, PermissionSubject } from '@/lib/permissions';

export interface LivePermissionsContextValue {
  userId: string;
  role: string | null;
  subject: PermissionSubject;
  permissions: Record<FeatureKey, boolean>;
  can: (feature: FeatureKey) => boolean;
}

const LivePermissionsContext = createContext<LivePermissionsContextValue | null>(null);

export function LivePermissionsProvider({
  userId,
  subject,
  permissions,
  children,
}: {
  userId: string;
  subject: PermissionSubject;
  permissions: Record<FeatureKey, boolean>;
  children: React.ReactNode;
}) {
  const value = useMemo<LivePermissionsContextValue>(
    () => ({
      userId,
      role: subject.role ?? null,
      subject,
      permissions,
      can: (feature: FeatureKey) => Boolean(permissions[feature]),
    }),
    [userId, subject, permissions],
  );

  return (
    <LivePermissionsContext.Provider value={value}>
      {children}
    </LivePermissionsContext.Provider>
  );
}

export function useLivePermissions(): LivePermissionsContextValue {
  const ctx = useContext(LivePermissionsContext);
  if (!ctx) {
    return {
      userId: '',
      role: null,
      subject: {},
      permissions: {} as Record<FeatureKey, boolean>,
      can: () => false,
    };
  }
  return ctx;
}
