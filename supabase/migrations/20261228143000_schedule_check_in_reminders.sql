BEGIN;

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM vault.decrypted_secrets
        WHERE name = 'smc_portal_url'
    ) THEN
        RAISE EXCEPTION 'Missing SMC portal URL in Vault';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM vault.decrypted_secrets
        WHERE name = 'smc_cron_secret'
    ) THEN
        RAISE EXCEPTION 'Missing SMC cron secret in Vault';
    END IF;
END;
$$;

SELECT cron.schedule(
    'smc-weekly-check-in-reminders',
    '*/5 8,9,17,18 * * 0,5',
    $job$
    SELECT net.http_post(
        url := (
            SELECT rtrim(decrypted_secret, '/')
            FROM vault.decrypted_secrets
            WHERE name = 'smc_portal_url'
        ) || '/api/cron/check-in-reminders?dryRun=false',

        headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer ' || (
                SELECT decrypted_secret
                FROM vault.decrypted_secrets
                WHERE name = 'smc_cron_secret'
            )
        ),

        body := '{}'::jsonb,
        timeout_milliseconds := 120000
    );
    $job$
);

COMMIT;