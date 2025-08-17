# FreeCourses - UK College Enrollment System

A production-ready full-stack application for government-funded provider enrollment into UK colleges and universities.

## Features

- **Applicant Intake**: Comprehensive form with 15+ fields and file uploads
- **Admin Dashboard**: Search, sort, and manage applicants with detailed views
- **Automated Enrollment**: Playwright-powered worker service for form automation
- **Real-time Tracking**: SSE streaming for live enrollment progress
- **Security**: Rate limiting, CSP headers, PII redaction, and authentication
- **Monitoring**: Health checks, metrics, and request logging

## Tech Stack

- **Frontend**: Next.js 14, TypeScript, Tailwind CSS, shadcn/ui
- **Backend**: Next.js API routes, MongoDB, Upstash Redis
- **Worker**: Node.js, Playwright, Docker
- **Storage**: AWS S3 with KMS encryption
- **Auth**: Clerk (with fallback)

## Quick Start

### Prerequisites

- Node.js 20+
- MongoDB Atlas account
- Upstash Redis account
- AWS S3 bucket with KMS key

### 1. Clone and Install

\`\`\`bash
git clone <repository-url>
cd freecourses
npm install
\`\`\`

### 2. Environment Setup

Copy `.env.example` to `.env.local` and configure:

\`\`\`bash
cp .env.example .env.local
\`\`\`

Required environment variables:
- `MONGODB_URI`: MongoDB connection string
- `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`: Redis configuration
- `AWS_*`: S3 and KMS configuration
- `ID_SALT`: Random string for UID generation
- `WORKER_AUTH_TOKEN`: Random secret for worker authentication
- `ADMIN_USERNAME` & `ADMIN_PASSWORD`: Admin credentials
- `ADMIN_EMAILS` & `NEXT_PUBLIC_ADMIN_EMAILS`: Admin email allowlist

### 3. Database Setup

The application will automatically create collections on first use. No manual setup required.

### 4. Deploy Main Application

Deploy to Vercel:

\`\`\`bash
vercel --prod
\`\`\`

Or run locally:

\`\`\`bash
npm run dev
\`\`\`

### 5. Deploy Worker Service

Build and deploy the worker:

\`\`\`bash
cd worker
docker build -t freecourses-worker .
\`\`\`

Deploy to Fly.io, Render, or your preferred container platform.

## Usage

### For Applicants

1. Visit `/apply` to complete the application form
2. Upload optional documents (photo, video, resume)
3. Submit application and receive confirmation

### For Administrators

1. Access `/admin` (authentication required)
2. View and search applicants
3. Click on applicants to view detailed information
4. Start enrollment processes for specific colleges
5. Monitor progress in real-time

### Monitoring

- Health checks: `/api/health`
- Metrics: `/api/metrics`
- Admin monitoring: `/admin/monitoring`

## Security Features

- **Rate Limiting**: 10 requests/minute for public APIs
- **CSP Headers**: Comprehensive content security policy
- **PII Redaction**: All logs automatically redact sensitive data
- **Authentication**: Clerk integration with email allowlist fallback
- **CORS**: Same-origin policy enforcement
- **File Validation**: Type and size validation for uploads
- **Worker Auth**: Token-based authentication for worker APIs

## Adding New Colleges

1. Add provider to `data/providers.json`
2. Create adapter file in `worker/adapters/provider-id.json`
3. Define automation steps for the college's form
4. Test thoroughly before production deployment

## Monitoring & Maintenance

- Monitor system health at `/api/health`
- View metrics and logs in admin dashboard
- Check worker logs for automation issues
- Monitor Redis queue length for bottlenecks

## Support

For technical support or questions:
- Check the health endpoint for system status
- Review logs in the admin monitoring dashboard
- Contact the development team for assistance

## License

Government use only. All rights reserved.
\`\`\`

\`\`\`typescriptreact file="lib/email.ts" isDeleted="true"
...deleted...
