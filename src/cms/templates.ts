const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c]);

export const dashboardUrl = () => (process.env.CMS_DASHBOARD_URL || 'http://localhost:3000').replace(/\/$/, '');

function layout(title: string, inner: string, cta?: { href: string; label: string }, footnote?: string) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#f4f6f9;font-family:'Segoe UI',Helvetica,Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6f9;padding:40px 0;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08);">
        <tr><td style="background:linear-gradient(135deg,#4f46e5,#7c3aed);padding:36px 40px;text-align:center;">
          <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:700;letter-spacing:-0.5px;">LearnSteer CMS</h1>
          <p style="margin:8px 0 0;color:rgba(255,255,255,0.8);font-size:13px;">Content Management System</p>
        </td></tr>
        <tr><td style="padding:40px;">
          ${inner}
          ${
            cta
              ? `<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
              <a href="${esc(cta.href)}" style="display:inline-block;background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:14px;font-weight:700;letter-spacing:0.3px;">${esc(cta.label)}</a>
            </td></tr></table>`
              : ''
          }
          ${footnote ? `<p style="margin:24px 0 0;color:#9ca3af;font-size:12px;text-align:center;">${esc(footnote)}</p>` : ''}
        </td></tr>
        <tr><td style="padding:20px 40px;border-top:1px solid #f3f4f6;text-align:center;">
          <p style="margin:0;color:#d1d5db;font-size:11px;">© ${new Date().getFullYear()} LearnSteer CMS · Secure Educational Platform</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function welcomeEmail(p: { name: string; email: string; role: string; tempPassword: string }) {
  return layout(
    'Welcome to LearnSteer CMS',
    `<h2 style="margin:0 0 8px;color:#111827;font-size:20px;font-weight:700;">Welcome, ${esc(p.name)}!</h2>
    <p style="margin:0 0 24px;color:#6b7280;font-size:14px;line-height:1.6;">
      You've been invited to join <strong>LearnSteer CMS</strong> as a <strong>${esc(p.role)}</strong>.
      Your account has been created — use the credentials below to sign in.
    </p>
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;margin-bottom:28px;">
      <tr><td style="padding:20px 24px;">
        <p style="margin:0 0 12px;font-size:11px;font-weight:700;color:#9ca3af;text-transform:uppercase;letter-spacing:0.8px;">Your Login Credentials</p>
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr><td style="padding:6px 0;font-size:13px;color:#6b7280;width:80px;">Email</td><td style="padding:6px 0;font-size:13px;color:#111827;font-weight:600;">${esc(p.email)}</td></tr>
          <tr><td style="padding:6px 0;font-size:13px;color:#6b7280;">Password</td><td style="padding:6px 0;"><code style="background:#ede9fe;color:#7c3aed;padding:3px 10px;border-radius:4px;font-size:14px;font-weight:700;letter-spacing:1px;">${esc(p.tempPassword)}</code></td></tr>
          <tr><td style="padding:6px 0;font-size:13px;color:#6b7280;">Role</td><td style="padding:6px 0;font-size:13px;color:#111827;font-weight:600;">${esc(p.role)}</td></tr>
        </table>
      </td></tr>
    </table>`,
    { href: `${dashboardUrl()}/login`, label: 'Sign In to Dashboard →' },
    "Please change your password after first login. If you didn't expect this invitation, ignore this email."
  );
}

export function workflowEmail(p: { heading: string; message: string; title: string; notes?: string; lessonId?: number }) {
  return layout(
    p.heading,
    `<h2 style="margin:0 0 8px;color:#111827;font-size:20px;font-weight:700;">${esc(p.heading)}</h2>
    <p style="margin:0 0 16px;color:#6b7280;font-size:14px;line-height:1.6;">${esc(p.message)}</p>
    <p style="margin:0 0 24px;color:#111827;font-size:15px;font-weight:600;">“${esc(p.title)}”</p>
    ${
      p.notes
        ? `<div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;padding:16px 20px;margin-bottom:24px;color:#9a3412;font-size:13px;line-height:1.6;white-space:pre-wrap;"><strong>Reviewer notes</strong><br/>${esc(p.notes)}</div>`
        : ''
    }`,
    {
      href: p.lessonId ? `${dashboardUrl()}/dashboard/content/lessons/${p.lessonId}` : `${dashboardUrl()}/dashboard/approval`,
      label: 'Open in Dashboard →',
    }
  );
}
