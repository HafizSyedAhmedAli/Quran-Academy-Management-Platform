export type GoogleConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  authUrl: string;
  tokenUrl: string;
  apiBaseUrl: string;
};

export type WhatsappConfig = {
  accessToken: string;
  phoneNumberId: string;
  appSecret: string;
  verifyToken: string;
  templateName: string;
  templateLanguage: string;
  graphVersion: string;
  apiBaseUrl: string;
};

type Env = Record<string, string | undefined>;

export function getGoogleConfig(env: Env = process.env): GoogleConfig | null {
  const clientId = env.GOOGLE_CLIENT_ID;
  const clientSecret = env.GOOGLE_CLIENT_SECRET;
  const redirectUri = env.GOOGLE_REDIRECT_URI;
  if (!clientId || !clientSecret || !redirectUri) return null;
  return {
    clientId,
    clientSecret,
    redirectUri,
    authUrl: env.GOOGLE_AUTH_URL || 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token',
    apiBaseUrl: env.GOOGLE_API_BASE_URL || 'https://www.googleapis.com',
  };
}

export function getWhatsappConfig(env: Env = process.env): WhatsappConfig | null {
  const accessToken = env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = env.WHATSAPP_PHONE_NUMBER_ID;
  const appSecret = env.WHATSAPP_APP_SECRET;
  const verifyToken = env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
  if (!accessToken || !phoneNumberId || !appSecret || !verifyToken) return null;
  return {
    accessToken,
    phoneNumberId,
    appSecret,
    verifyToken,
    templateName: env.WHATSAPP_REPORT_TEMPLATE || 'monthly_report',
    templateLanguage: env.WHATSAPP_TEMPLATE_LANGUAGE || 'en',
    graphVersion: env.WHATSAPP_GRAPH_VERSION || 'v25.0',
    apiBaseUrl: env.WHATSAPP_API_BASE_URL || 'https://graph.facebook.com',
  };
}

export function getTokenEncryptionKey(env: Env = process.env): Buffer {
  const key = Buffer.from(env.TOKEN_ENCRYPTION_KEY ?? '', 'base64');
  if (key.length !== 32) {
    throw new Error(
      'TOKEN_ENCRYPTION_KEY must be 32 random bytes, base64 encoded (openssl rand -base64 32)',
    );
  }
  return key;
}
