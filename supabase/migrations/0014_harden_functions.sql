-- Dọn cảnh báo bảo mật của Supabase advisor:
-- hàm trigger không cần gọi qua /rest/v1/rpc, và cố định search_path cho hàm thường.
revoke execute on function
  public.handle_new_user(), public.refresh_rating(), public.applications_after(),
  public.jobs_status_after(), public.applications_notify(), public.jobs_notify_new(),
  public.jobs_notify_filled(), public.jobs_filled_at()
  from public, anon, authenticated;
revoke execute on function public.is_admin(), public.is_active_user() from public, anon;

alter function public.jobs_filled_at() set search_path = public;
alter function public.job_brief(public.jobs) set search_path = public;
alter function public.km_between(float8, float8, float8, float8) set search_path = public;
