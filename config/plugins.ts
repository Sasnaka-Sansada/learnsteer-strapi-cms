import type { Core } from '@strapi/strapi';

const allowedMediaTypes = [
  'image/*',
  'video/*',
  'audio/*',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.*',
  'text/plain',
  'text/csv',
];

const deniedTypes = [
  'image/svg+xml',
  'application/vnd.microsoft.portable-executable',
  'application/x-msdownload',
  'application/x-msdos-program',
  'application/x-executable',
  'application/x-dosexec',
  'application/x-sh',
  'text/x-shellscript',
  'application/x-mach-binary',
];

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Plugin => {
  const smtpPort = env.int('SMTP_PORT', 465);
  // Cloudflare R2 (S3-compatible). When R2_BUCKET is not set, uploads stay on
  // the local disk (public/uploads), which is fine for development only.
  const useR2 = !!env('R2_BUCKET');

  return {
    'users-permissions': {
      config: {
        jwtManagement: 'refresh',
        sessions: {
          httpOnly: true,
        },
      },
    },
    email: env('SMTP_HOST')
      ? {
          config: {
            provider: 'nodemailer',
            providerOptions: {
              host: env('SMTP_HOST'),
              port: smtpPort,
              secure: smtpPort === 465,
              auth: {
                user: env('SMTP_USER'),
                pass: (env('SMTP_PASS', '') as string).replace(/\s+/g, ''),
              },
            },
            settings: {
              defaultFrom: env('SMTP_FROM', env('SMTP_USER')),
              defaultReplyTo: env('SMTP_REPLY_TO', env('SMTP_FROM', env('SMTP_USER'))),
            },
          },
        }
      : {},
    upload: {
      config: {
        ...(useR2
          ? {
              provider: 'aws-s3',
              providerOptions: {
                // Public bucket URL (r2.dev or a custom domain like cdn.learnsteer.lk)
                baseUrl: env('R2_PUBLIC_URL'),
                s3Options: {
                  endpoint: `https://${env('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`,
                  region: 'auto',
                  forcePathStyle: true,
                  credentials: {
                    accessKeyId: env('R2_ACCESS_KEY_ID'),
                    secretAccessKey: env('R2_SECRET_ACCESS_KEY'),
                  },
                  params: {
                    Bucket: env('R2_BUCKET'),
                  },
                },
              },
              actionOptions: { upload: {}, uploadStream: {}, delete: {} },
            }
          : {}),
        security: {
          allowedTypes: allowedMediaTypes,
          deniedTypes,
        },
      },
    },
  };
};

export default config;
