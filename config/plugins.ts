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
  // Azure Blob Storage (primary cloud media storage). Falls back to Cloudflare R2
  // if R2_BUCKET is set, or local disk (public/uploads) for local development.
  const useAzureBlob = !!env('STORAGE_ACCOUNT') && !!env('STORAGE_ACCOUNT_KEY');
  const useR2 = !useAzureBlob && !!env('R2_BUCKET');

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
        ...(useAzureBlob
          ? {
              provider: 'strapi-provider-upload-azure-storage',
              providerOptions: {
                authType: 'default',
                account: env('STORAGE_ACCOUNT'),
                accountKey: env('STORAGE_ACCOUNT_KEY'),
                serviceBaseURL: env('STORAGE_URL', `https://${env('STORAGE_ACCOUNT')}.blob.core.windows.net`),
                containerName: env('STORAGE_CONTAINER_NAME', 'media'),
                defaultPath: env('STORAGE_DEFAULT_PATH', 'uploads'),
                ...(env('STORAGE_CDN_URL') ? { cdnBaseURL: env('STORAGE_CDN_URL') } : {}),
              },
            }
          : useR2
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
