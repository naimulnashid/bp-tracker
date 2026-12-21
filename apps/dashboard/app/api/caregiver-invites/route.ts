import { handleCaregiverInvitesGet } from '@/lib/caregiver-handlers';

export async function GET(request: Request) {
  return handleCaregiverInvitesGet(request);
}
