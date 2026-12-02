-- Remove expired per-user API rate-limit windows.
-- Keep the most recent 48 hours for operational visibility while bounding table growth.

select cron.schedule(
  'pocketmart-rate-limit-cleanup',
  '15 0 * * *',
  $$
    delete from private.api_rate_limits
    where window_started_at < now() - interval '48 hours';
  $$
);
