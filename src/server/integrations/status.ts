import type { Actor } from '@/server/domain/access-policy';
import { getWhatsappConfig } from '@/server/config/integrations';
import { requireTeacher } from '@/server/students/shared';
import { getGoogleStatus } from './google/google-connection';

export async function getIntegrationStatus(actor: Actor) {
  requireTeacher(actor);
  const whatsapp = getWhatsappConfig();
  return {
    google: await getGoogleStatus(actor),
    whatsapp: { configured: whatsapp !== null, templateName: whatsapp?.templateName ?? null },
  };
}
