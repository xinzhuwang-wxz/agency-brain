// notifications-pack reference: typed template registry.
// Add new emails by adding entries here, NOT by hand-writing strings in handlers.

export type TemplateRegistry = typeof templates;
export type TemplateId = keyof TemplateRegistry;
export type TemplateVars<T extends TemplateId> = Parameters<TemplateRegistry[T]['render']>[0];

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

const wrap = (subject: string, body: string): RenderedEmail => ({
  subject,
  html: `<!DOCTYPE html><html><body style="font-family:system-ui,sans-serif">${body}</body></html>`,
  text: stripHtml(body),
});

export const templates = {
  welcome: {
    render: (v: { name: string | null; verifyLink: string }) =>
      wrap(
        'Welcome',
        `<p>Hi ${escape(v.name ?? 'there')},</p>
         <p>Confirm your email: <a href="${escape(v.verifyLink)}">${escape(v.verifyLink)}</a></p>`,
      ),
  },
  passwordReset: {
    render: (v: { resetLink: string }) =>
      wrap(
        'Reset your password',
        `<p>Click to reset: <a href="${escape(v.resetLink)}">${escape(v.resetLink)}</a></p>
         <p>This link expires in 1 hour. If you didn't request it, ignore this email.</p>`,
      ),
  },
  invitation: {
    render: (v: { inviterName: string; orgName: string; acceptLink: string }) =>
      wrap(
        `${v.inviterName} invited you to ${v.orgName}`,
        `<p>${escape(v.inviterName)} invited you to join <b>${escape(v.orgName)}</b>.</p>
         <p><a href="${escape(v.acceptLink)}">Accept invitation</a></p>`,
      ),
  },
  paymentFailed: {
    render: (v: { plan: string; updateLink: string }) =>
      wrap(
        'Payment failed',
        `<p>We couldn't charge your card for the <b>${escape(v.plan)}</b> plan.</p>
         <p><a href="${escape(v.updateLink)}">Update payment method</a></p>`,
      ),
  },
} satisfies Record<string, { render: (vars: never) => RenderedEmail }>;

function escape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripHtml(s: string): string {
  return s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}
