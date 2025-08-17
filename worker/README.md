# FreeCourses Worker Service

Automated enrollment worker service using Playwright for form automation.

## Setup

1. Install dependencies:
\`\`\`bash
npm install
\`\`\`

2. Install Playwright browsers:
\`\`\`bash
npx playwright install --with-deps chromium
\`\`\`

3. Configure environment variables:
\`\`\`bash
cp .env.example .env
# Edit .env with your configuration
\`\`\`

4. Build the service:
\`\`\`bash
npm run build
\`\`\`

5. Start the service:
\`\`\`bash
npm start
\`\`\`

## Development

Run in development mode with hot reload:
\`\`\`bash
npm run dev
\`\`\`

## Docker Deployment

Build the Docker image:
\`\`\`bash
docker build -t freecourses-worker .
\`\`\`

Run the container:
\`\`\`bash
docker run -d \
  --name freecourses-worker \
  --env-file .env \
  freecourses-worker
\`\`\`

## Adding New Providers

1. Create a new adapter file in `adapters/provider-id.json`
2. Define the automation steps following the existing format
3. Test the adapter thoroughly
4. Update the main application's provider list

## Adapter Step Types

- `goto`: Navigate to URL
- `waitFor`: Wait for element to appear
- `fill`: Fill form field
- `select`: Select dropdown option
- `click`: Click element
- `upload`: Upload file
- `assertVisible`: Assert element is visible
- `pauseForHuman`: Pause for manual intervention
- `sleep`: Wait for specified time

## Security

- All PII is redacted from logs
- Screenshots are optional and stored securely
- Worker authentication required for all API calls
- Restricted to allowed college domains only
