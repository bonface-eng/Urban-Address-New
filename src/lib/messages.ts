/**
 * Centralised, user-friendly messaging helper.
 *
 * Maps raw technical errors, network issues, and status codes into plain,
 * polite English suitable for staff and customers. Technical details are
 * logged to the console only and never displayed in the UI.
 */

export const MESSAGES = {
  // Authentication
  wrongLogin: "That email or password isn't right. Please try again.",
  pendingApproval:
    "Your account is waiting for approval. We'll let you in as soon as an administrator approves it.",
  declinedAccount:
    "Your account can't be used right now. Please contact an administrator.",
  signInRequired: 'Please sign in to continue.',
  googleSignInUnavailable:
    "We couldn't start Google sign-in right now. Please try again or use your email and password.",
  pinInvalid:
    "That email or PIN isn't right, or quick PIN sign-in isn't set up for this account.",
  pinLocked:
    'Too many incorrect PIN attempts. Please wait 10 minutes or sign in with your password.',
  pinUnavailable:
    'Quick PIN sign-in is unavailable right now. Please sign in with your email and password.',

  // Connectivity & generic errors
  network: "We couldn't connect. Check your internet and try again.",
  generic: 'Something went wrong on our side. Please try again in a moment.',
  permissionDenied:
    "You don't have access to this page. Ask an administrator if you need it.",
  duplicateRecord: 'A matching record already exists. Please check and try again.',
  notFound: "We couldn't find what you were looking for. Please refresh and try again.",

  // Save & action successes
  saved: 'Saved successfully.',
  saleCompleted: 'Sale completed. Thank you!',
  sentToKitchen: 'Bill sent to the kitchen.',
  billHeld: 'Bill saved. You can recall it any time.',
  billUpdated: 'Saved bill updated.',
  heldBillCleared: 'Held bill cleared.',
  heldBillClearFailed: "We couldn't clear this bill. Please try again.",
  heldBillClearDenied: "You don't have permission to clear this bill.",
  heldBillClearPendingSetup:
    "Clearing held bills isn't enabled yet. Please ask an administrator to finish setup.",
  heldBillAlreadyPaid: "This bill has already been paid and can't be cleared.",
  receiptReprint: 'Duplicate copy opened. No new sale was created.',
  profileSaved: 'Your profile details were updated.',
  passwordUpdated: 'Your password has been updated.',
  pinSaved: 'Your quick sign-in PIN has been saved.',
  pinRemoved: 'Your quick sign-in PIN has been removed.',
  productSaved: 'Product saved.',
  stockUpdated: 'Stock updated.',
  imageUploaded: 'Image uploaded.',
  imageTooLarge: 'That image is too large. Please choose one under 2 MB.',
  imageBadType: 'Please choose a JPG, PNG, or WebP image.',
  imageUploadUnavailable: "Image uploads aren't available right now. Please try again later.",
  cantChangePermission: "You don't have permission to change this.",
  saveFailed: "We couldn't save your changes. Please try again.",
  staffSaved: 'Team member details saved.',
  staffDeactivated: 'Team member deactivated.',
  passwordResetSent: 'Password reset email sent.',
  noAccessPage: "You don't have access to this page. Ask an administrator if you need it.",
  noAccountAccess: 'Your account has no access yet. Please contact an administrator.',
  noPermissionAction: "You don't have permission to do this.",
  syncedLive: 'Updated. Everyone will see the change straight away.',
  backOnline: "You're back online.",
  connectionLost: 'Connection lost. Trying to reconnect...',
  conflictNotice: 'Someone else updated this item. Showing the latest details.',

  // Empty states
  emptyGeneric: 'Nothing here yet. Add your first item to get started.',
  emptySales: 'No sales for this period yet.',
  emptyPeriod: 'No records for this period yet.',
  emptyInventory: 'No products or services found. Try adjusting your search.',
  emptyStaff: 'No team members match your search.',
  emptyExpenses: 'No petty cash records for this period yet.',
  emptyKitchen: 'All kitchen orders are complete. New food orders will appear here.',
  emptyCommissions: 'No commission entries for this period yet.',
  emptyBranches: 'No branches listed yet. Add your first location to get started.',
  emptyApprovals: 'No pending access requests right now.',
} as const;

function extractRawErrorText(error: unknown): string {
  if (!error) return '';
  if (typeof error === 'string') return error;
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && 'message' in error) {
    return String((error as { message?: unknown }).message || '');
  }
  return '';
}

function extractErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    return String((error as { code?: unknown }).code || '');
  }
  return '';
}

/**
 * Converts any caught error into safe, plain English while logging the raw
 * detail to the console for debugging.
 */
export function friendlyError(
  error: unknown,
  fallback: string = MESSAGES.generic,
  context?: string
): string {
  const raw = extractRawErrorText(error);
  const code = extractErrorCode(error);
  const lower = raw.toLowerCase();

  if (context && (raw || code)) {
    console.error(`[${context}]`, { code: code || undefined, message: raw || undefined });
  }

  // Offline / network errors
  if (
    (typeof navigator !== 'undefined' && navigator.onLine === false) ||
    lower.includes('failed to fetch') ||
    lower.includes('fetch failed') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('enotfound') ||
    lower.includes('econnrefused')
  ) {
    return MESSAGES.network;
  }

  // Permission / access errors
  if (
    code === '42501' ||
    lower.includes('permission denied') ||
    lower.includes('row-level security') ||
    lower.includes('not authorized') ||
    lower.includes('not authorised') ||
    lower.includes('jwt expired') ||
    lower.includes('unauthorized')
  ) {
    return MESSAGES.permissionDenied;
  }

  // Login credential errors
  if (
    lower.includes('invalid login credentials') ||
    lower.includes('invalid email or password') ||
    lower.includes('email not confirmed')
  ) {
    return lower.includes('not confirmed')
      ? 'Please check your email and confirm your address before signing in.'
      : MESSAGES.wrongLogin;
  }

  // Duplicate / unique constraint
  if (
    code === '23505' ||
    lower.includes('duplicate key') ||
    lower.includes('already registered') ||
    lower.includes('already exists')
  ) {
    return MESSAGES.duplicateRecord;
  }

  // Rate limits
  if (lower.includes('too many') || lower.includes('rate limit') || lower.includes('429')) {
    return 'Too many attempts. Please wait a few minutes and try again.';
  }

  // Account status
  if (lower.includes('suspended') || lower.includes('disabled') || lower.includes('deactivated')) {
    return MESSAGES.declinedAccount;
  }
  if (lower.includes('pending approval') || lower.includes('awaiting approval')) {
    return MESSAGES.pendingApproval;
  }

  // If the fallback is already safe and plain, return it directly.
  return fallback;
}
