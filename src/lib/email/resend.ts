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

interface SendStaffOtpEmailParams {
  to: string;
  code: string;
  businessName: string;
  role: 'owner' | 'staff' | 'driver';
}

export async function sendStaffOtpEmail({
  to,
  code,
  businessName,
  role,
}: SendStaffOtpEmailParams) {
  if (!resend) {
    console.warn('[Resend] RESEND_API_KEY not configured. Cannot send OTP email.');
    return { success: false, error: 'Missing RESEND_API_KEY' };
  }

  const roleLabel =
    role === 'driver'
      ? 'Repartidor (Delivery)'
      : role === 'staff'
      ? 'Cocina / Mostrador (KDS)'
      : 'Administrador';

  try {
    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 520px; margin: 0 auto; background-color: #18181B; color: #FFFFFF; border-radius: 24px; padding: 36px; border: 1px solid #27272A;">
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="width: 48px; height: 48px; background-color: #FACC15; color: #000000; font-size: 22px; font-weight: 900; line-height: 48px; border-radius: 14px; margin: 0 auto 14px;">
            M
          </div>
          <h1 style="color: #FFFFFF; font-size: 20px; font-weight: 900; margin: 0 0 6px;">Tu código de ingreso</h1>
          <p style="color: #A1A1AA; font-size: 13px; margin: 0;">
            Acceso a <strong style="color: #FFFFFF;">${businessName}</strong> · ${roleLabel}
          </p>
        </div>

        <div style="background-color: #09090B; border: 1px solid #3F3F46; border-radius: 18px; padding: 24px; text-align: center; margin: 24px 0;">
          <p style="margin: 0 0 10px; font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #A1A1AA;">
            Código OTP de un solo uso
          </p>
          <div style="font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 34px; font-weight: 900; letter-spacing: 6px; color: #FACC15;">
            ${code}
          </div>
        </div>

        <p style="color: #A1A1AA; font-size: 12px; text-align: center; line-height: 1.6; margin: 0 0 20px;">
          Ingresá este código en la pantalla de inicio de sesión. Si no solicitaste este acceso, podés ignorar este correo.
        </p>

        <div style="border-top: 1px solid #27272A; padding-top: 16px; text-align: center; font-size: 11px; color: #71717A;">
          © ${new Date().getFullYear()} Mankerz Eats · Acceso seguro sin contraseña
        </div>
      </div>
    `;

    const result = await resend.emails.send({
      from: DEFAULT_FROM,
      to,
      subject: `${code} es tu código de acceso a ${businessName}`,
      html: htmlContent,
    });

    if ((result as any)?.error) {
      return { success: false, error: (result as any).error.message || 'Error al enviar correo' };
    }

    return { success: true, data: result };
  } catch (error: any) {
    console.error('[Resend] Error sending OTP email:', error);
    return { success: false, error: error.message };
  }
}

interface SendStaffInviteEmailParams {
  to: string;
  businessName: string;
  role: 'staff' | 'driver';
  branchName?: string | null;
}

export async function sendStaffInviteEmail({
  to,
  businessName,
  role,
  branchName,
}: SendStaffInviteEmailParams) {
  if (!resend) {
    console.warn('[Resend] RESEND_API_KEY not configured. Skipping staff invite email.');
    return { success: false, error: 'Missing API key' };
  }

  const appDomain = process.env.NEXT_PUBLIC_APP_DOMAIN || 'eats.mankerz.xyz';
  const loginUrl = `https://${appDomain}/login`;
  const roleLabel = role === 'driver' ? 'Repartidor (Delivery)' : 'Personal de Cocina / Mostrador (KDS)';

  try {
    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 560px; margin: 0 auto; background-color: #18181B; color: #FFFFFF; border-radius: 24px; padding: 36px; border: 1px solid #27272A;">
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="width: 48px; height: 48px; background-color: #FACC15; color: #000000; font-size: 22px; font-weight: 900; line-height: 48px; border-radius: 14px; margin: 0 auto 14px;">
            M
          </div>
          <h1 style="color: #FFFFFF; font-size: 22px; font-weight: 900; margin: 0 0 8px;">¡Te sumaron al equipo!</h1>
          <p style="color: #A1A1AA; font-size: 14px; margin: 0;">
            Ya tenés acceso operativo en <strong style="color: #FACC15;">${businessName}</strong>
          </p>
        </div>

        <div style="background-color: #27272A; border-radius: 16px; padding: 20px; margin-bottom: 24px;">
          <p style="margin: 0 0 6px; font-size: 12px; color: #A1A1AA;">Rol asignado:</p>
          <p style="margin: 0 0 14px; font-size: 15px; font-weight: 700; color: #FFFFFF;">${roleLabel}</p>
          ${
            branchName
              ? `<p style="margin: 0 0 6px; font-size: 12px; color: #A1A1AA;">Sucursal asignada:</p>
                 <p style="margin: 0 0 14px; font-size: 14px; font-weight: 600; color: #FFFFFF;">${branchName}</p>`
              : ''
          }
          <p style="margin: 0 0 6px; font-size: 12px; color: #A1A1AA;">¿Cómo ingresar?</p>
          <p style="margin: 0; font-size: 13px; color: #D4D4D8; line-height: 1.5;">
            No necesitás contraseña. Entrá al portal de acceso, elegí tu rol, ingresá tu correo (<strong>${to}</strong>) y te enviaremos un código OTP al instante.
          </p>
        </div>

        <div style="text-align: center; margin: 28px 0 20px;">
          <a href="${loginUrl}" style="background-color: #FACC15; color: #000000; font-weight: 800; font-size: 14px; text-decoration: none; padding: 14px 28px; border-radius: 14px; display: inline-block;">
            Ingresar con Código OTP →
          </a>
        </div>

        <div style="border-top: 1px solid #27272A; padding-top: 16px; text-align: center; font-size: 11px; color: #71717A;">
          © ${new Date().getFullYear()} Mankerz Eats
        </div>
      </div>
    `;

    const data = await resend.emails.send({
      from: DEFAULT_FROM,
      to,
      subject: `Acceso habilitado en ${businessName} - Mankerz Eats`,
      html: htmlContent,
    });

    return { success: true, data };
  } catch (error: any) {
    console.error('[Resend] Error sending staff invite email:', error);
    return { success: false, error: error.message };
  }
}

interface SendBusinessStatusEmailParams {
  to: string;
  businessName: string;
  slug: string;
  status: 'suspended' | 'paused' | 'active';
  reason?: string;
}

export async function sendBusinessStatusEmail({
  to,
  businessName,
  slug,
  status,
  reason,
}: SendBusinessStatusEmailParams) {
  if (!resend) {
    console.warn('[Resend] RESEND_API_KEY not configured. Skipping status notice email.');
    return { success: false, error: 'Missing API key' };
  }

  const appDomain = process.env.NEXT_PUBLIC_APP_DOMAIN || 'eats.mankerz.xyz';
  const storeUrl = `https://${appDomain}/${slug}`;

  const isSuspended = status === 'suspended';
  const isPaused = status === 'paused';

  const badgeColor = isSuspended ? '#EF4444' : isPaused ? '#F59E0B' : '#10B981';
  const title = isSuspended
    ? 'Cuenta Suspendida Temporalmente'
    : isPaused
    ? 'Tu Negocio fue Pausado'
    : '¡Tu Cuenta fue Reactivada!';
  const subtitle = isSuspended
    ? `El acceso a la tienda y paneles de ${businessName} fue suspendido temporalmente.`
    : isPaused
    ? `La tienda pública de ${businessName} se encuentra pausada de forma temporal.`
    : `Ya podés volver a operar y recibir pedidos en ${businessName}.`;

  try {
    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 560px; margin: 0 auto; background-color: #18181B; color: #FFFFFF; border-radius: 24px; padding: 36px; border: 1px solid #27272A;">
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="width: 48px; height: 48px; background-color: #FACC15; color: #000000; font-size: 22px; font-weight: 900; line-height: 48px; border-radius: 14px; margin: 0 auto 14px;">
            M
          </div>
          <span style="display: inline-block; padding: 4px 12px; border-radius: 999px; font-size: 11px; font-weight: 700; color: ${badgeColor}; border: 1px solid ${badgeColor}; margin-bottom: 12px;">
            ${isSuspended ? 'SUSPENDIDA' : isPaused ? 'PAUSADA' : 'ACTIVA'}
          </span>
          <h1 style="color: #FFFFFF; font-size: 22px; font-weight: 900; margin: 0 0 8px;">${title}</h1>
          <p style="color: #A1A1AA; font-size: 14px; margin: 0;">${subtitle}</p>
        </div>

        <div style="background-color: #27272A; border-radius: 16px; padding: 20px; margin-bottom: 24px;">
          <p style="margin: 0 0 6px; font-size: 12px; color: #A1A1AA;">Negocio:</p>
          <p style="margin: 0 0 14px; font-size: 15px; font-weight: 700; color: #FFFFFF;">${businessName} (/${slug})</p>
          ${
            reason
              ? `<p style="margin: 0 0 6px; font-size: 12px; color: #A1A1AA;">Motivo informado:</p>
                 <p style="margin: 0 0 14px; font-size: 13px; color: #FDE68A; line-height: 1.5;">${reason}</p>`
              : ''
          }
          <p style="margin: 0; font-size: 12px; color: #D4D4D8; line-height: 1.5;">
            Tus productos, sucursales e historial de pedidos permanecen resguardados de forma segura.
          </p>
        </div>

        <div style="text-align: center; margin: 24px 0 20px;">
          ${
            status === 'active'
              ? `<a href="${storeUrl}/admin" style="background-color: #FACC15; color: #000000; font-weight: 800; font-size: 14px; text-decoration: none; padding: 14px 28px; border-radius: 14px; display: inline-block;">
                  Ingresar a mi Panel →
                </a>`
              : `<a href="https://wa.me/5491173858332?text=Hola%20Mankerz%20Studio,%20consulto%20por%20el%20estado%20de%20mi%20cuenta%20${encodeURIComponent(slug)}" style="background-color: #FACC15; color: #000000; font-weight: 800; font-size: 14px; text-decoration: none; padding: 14px 28px; border-radius: 14px; display: inline-block;">
                  Contactar a Soporte Mankerz Studio
                </a>`
          }
        </div>

        <div style="border-top: 1px solid #27272A; padding-top: 16px; text-align: center; font-size: 11px; color: #71717A;">
          © ${new Date().getFullYear()} Mankerz Eats · Administración de Plataforma
        </div>
      </div>
    `;

    const data = await resend.emails.send({
      from: DEFAULT_FROM,
      to,
      subject: `${title} - ${businessName} | Mankerz Eats`,
      html: htmlContent,
    });

    return { success: true, data };
  } catch (error: any) {
    console.error('[Resend] Error sending business status email:', error);
    return { success: false, error: error.message };
  }
}
