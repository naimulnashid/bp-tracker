import { handleAcceptInvitePost } from '@/lib/caregiver-handlers';

export async function POST(request: Request) {
  return handleAcceptInvitePost(request);
}
