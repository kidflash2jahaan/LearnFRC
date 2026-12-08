-- Admin analytics RPCs are SECURITY DEFINER and were executable by anon and
-- authenticated through /rest/v1/rpc, so anyone with the public key could read
-- site traffic, top pages, signup sources and lesson completion counts. The
-- admin dashboard calls them server-side with the service role, so only that
-- role keeps EXECUTE.
revoke execute on function public.guest_progress_stats() from public, anon, authenticated;
revoke execute on function public.online_visitors(integer) from public, anon, authenticated;
revoke execute on function public.page_view_summary() from public, anon, authenticated;
revoke execute on function public.page_views_daily(integer) from public, anon, authenticated;
revoke execute on function public.referral_surfaces() from public, anon, authenticated;
revoke execute on function public.top_lessons(integer) from public, anon, authenticated;
revoke execute on function public.top_pages(integer) from public, anon, authenticated;
revoke execute on function public.visitor_sources() from public, anon, authenticated;

grant execute on function public.guest_progress_stats() to service_role;
grant execute on function public.online_visitors(integer) to service_role;
grant execute on function public.page_view_summary() to service_role;
grant execute on function public.page_views_daily(integer) to service_role;
grant execute on function public.referral_surfaces() to service_role;
grant execute on function public.top_lessons(integer) to service_role;
grant execute on function public.top_pages(integer) to service_role;
grant execute on function public.visitor_sources() to service_role;
