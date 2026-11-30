import { Resend } from 'resend';

const resendApiKey = process.env.RESEND_API_KEY;

export const resend = resendApiKey ? new Resend(resendApiKey) : null;

// Official verified domain sender
export const DEFAULT_FROM = 'Mankerz Eats <notificaciones@mankerz.xyz>';

interface SendWelcomeEmailParams {
  to: string;
  businessName: string;
  slug: string;
}

export async function sendWelcomeEmail({ to, businessName, slug }: SendWelcomeEmailParams) {
  if (!resend) {
    console.warn('[Resend] RESEND_API_KEY not configured. Skipping welcome email.');
    return { success: false, error: 'Missing API key' };
  }

  try {
    const appDomain = process.env.NEXT_PUBLIC_APP_DOMAIN || 'eats.mankerz.xyz';
    const storeUrl = `https://${appDomain}/${slug}`;
    const adminUrl = `https://${appDomain}/${slug}/admin`;

    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #18181B; color: #FFFFFF; border-radius: 24px; padding: 36px; border: 1px solid #27272A;">
        <div style="text-align: center; margin-bottom: 28px;">
          <div style="width: 52px; height: 52px; background-color: #FACC15; color: #000000; font-size: 24px; font-weight: 900; line-height: 52px; border-radius: 16px; margin: 0 auto 16px;">
            M
          </div>
          <h1 style="color: #FFFFFF; font-size: 24px; font-weight: 900; margin: 0 0 8px;">¡Bienvenido a Mankerz Eats!</h1>
          <p style="color: #A1A1AA; font-size: 14px; margin: 0;">Tu restaurante digital ya está activo y listo para configurarse.</p>
        </div>

        <div style="background-color: #27272A; border-radius: 16px; padding: 20px; margin-bottom: 24px;">
          <p style="margin: 0 0 8px; font-size: 13px; color: #A1A1AA;">Nombre del Negocio:</p>
          <p style="margin: 0 0 16px; font-size: 16px; font-weight: 700; color: #FACC15;">${businessName}</p>

          <p style="margin: 0 0 8px; font-size: 13px; color: #A1A1AA;">Tu URL pública de menú digital:</p>
          <p style="margin: 0 0 16px; font-size: 14px; font-family: monospace; color: #38BDF8;">
            <a href="${storeUrl}" style="color: #38BDF8; text-decoration: none;">${storeUrl}</a>
          </p>

          <p style="margin: 0 0 8px; font-size: 13px; color: #A1A1AA;">Acceso al Panel de Administrador:</p>
          <p style="margin: 0; font-size: 14px; font-family: monospace; color: #4ADE80;">
            <a href="${adminUrl}" style="color: #4ADE80; text-decoration: none;">${adminUrl}</a>
          </p>
        </div>

        <div style="text-align: center; margin: 32px 0 24px;">
          <a href="${adminUrl}" style="background-color: #FACC15; color: #000000; font-weight: 800; font-size: 14px; text-decoration: none; padding: 14px 28px; border-radius: 14px; display: inline-block;">
            Ir al Panel de Control →
          </a>
        </div>

        <div style="border-top: 1px solid #27272A; padding-top: 20px; text-align: center; font-size: 12px; color: #71717A;">
          <p style="margin: 0 0 4px;">Tenés 14 días de prueba gratis completos con todas las funciones activas.</p>
          <p style="margin: 0;">© ${new Date().getFullYear()} Mankerz Eats. Diseñado para revolucionar la gastronomía.</p>
        </div>
      </div>
    `;

    const data = await resend.emails.send({
      from: DEFAULT_FROM,
      to,
      subject: `¡Bienvenido a Mankerz Eats! - ${businessName} está listo`,
      html: htmlContent,
    });

    return { success: true, data };
  } catch (error: any) {
    console.error('[Resend] Error sending welcome email:', error);
    return { success: false, error: error.message };
  }
}
