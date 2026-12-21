# Tara AI project rules

Source of truth: docs/spec.pdf. If something is unclear, ask before coding.

## Stack
pnpm monorepo, TypeScript strict, React + Vite + Tailwind, Express, Prisma,
PostgreSQL, Redis + BullMQ. Ask before adding any other dependency.

## Way of working
- Plan first and wait for approval. Work on one phase only.
- Small files; business logic in services, not routes or components.
- Write tests with each feature. Run lint, typecheck and tests before finishing.
- For UI work, open the app in the browser and attach screenshots at 360 and 1440.

## UI
- Use tokens and components from packages/ui. No ad hoc colours or button styles.
- Every screen: loading, empty, error and success states; keyboard accessible.

## Never
- Hardcode metrics, fake provider responses as real, or show dead buttons.
- Commit secrets, run destructive commands, or send real messages without approval.

Sample data belongs only in the development seed script and must be clearly fictional.
