# Apex Auto Spa

A responsive mobile detailing website and booking application built with Next.js, TypeScript, and Supabase.

The application includes a service estimate calculator, booking requests, and a protected operations workspace.

## Development

Use Node.js 24.

```sh
npm ci
npm run dev
```

Copy the example environment file to a local ignored environment file for a development database. Production configuration and account onboarding are managed separately.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run e2e
```

The automated tests use synthetic test data. No production credentials or customer records are included.
