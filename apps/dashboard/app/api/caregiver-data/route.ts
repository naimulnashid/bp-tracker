import { handleCaregiverDataGet } from '@/lib/caregiver-handlers';

export async function GET(request: Request) {
  return handleCaregiverDataGet(request);
}
