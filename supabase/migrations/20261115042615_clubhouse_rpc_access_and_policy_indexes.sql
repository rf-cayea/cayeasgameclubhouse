begin;
-- Keep privileged trigger/reward entrypoints off the browser RPC surface.
DO $$
DECLARE fn record;
BEGIN
 FOR fn IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prosecdef
 LOOP EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon',fn.signature); END LOOP;
 FOR fn IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname IN ('clubhouse_check_content','clubhouse_initialize_user','clubhouse_invalidate','rls_auto_enable','credit_rummy_match','credit_spades_match')
 LOOP EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM authenticated',fn.signature); END LOOP;
END $$;
CREATE INDEX IF NOT EXISTS clubhouse_chat_user_id_idx ON public.clubhouse_chat(user_id);
CREATE INDEX IF NOT EXISTS clubhouse_posts_user_id_idx ON public.clubhouse_posts(user_id);
CREATE INDEX IF NOT EXISTS moderation_audit_report_id_idx ON public.moderation_audit(report_id);
CREATE INDEX IF NOT EXISTS rummy_reward_receipts_user_id_idx ON public.rummy_reward_receipts(user_id);
CREATE INDEX IF NOT EXISTS store_purchases_item_id_idx ON public.store_purchases(item_id);
ALTER POLICY wallets_read_own ON public.wallets USING (user_id=(SELECT auth.uid()));
ALTER POLICY awards_read_own ON public.point_awards USING (user_id=(SELECT auth.uid()));
ALTER POLICY posts_read_own_ids ON public.clubhouse_posts USING (user_id=(SELECT auth.uid()));
ALTER POLICY posts_create_own ON public.clubhouse_posts WITH CHECK (user_id=(SELECT auth.uid()));
ALTER POLICY chat_create_own ON public.clubhouse_chat WITH CHECK (user_id=(SELECT auth.uid()));
ALTER POLICY posts_delete_own ON public.clubhouse_posts USING (user_id=(SELECT auth.uid()));
ALTER POLICY invalidations_members ON public.clubhouse_invalidations USING ((SELECT auth.uid()) IS NOT NULL);
ALTER POLICY profiles_read_own ON public.profiles USING (user_id=(SELECT auth.uid()));
commit;
