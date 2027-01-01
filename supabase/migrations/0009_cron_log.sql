-- keep only a week of the scheduler's own run history (it is never trimmed by itself)
select cron.schedule('zanqa-cron-log', '30 3 * * *', $$delete from cron.job_run_details where start_time < now() - interval '7 days'$$);
