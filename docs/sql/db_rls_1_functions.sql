-- PR-B SQL-1: 関数と索引の追加のみ(mainへのマージ「前」に実行する)
-- 既存のデータ・権限・ポリシーは変更しない。再実行しても安全。
begin;

create index if not exists rate_limits_lookup_idx
  on public.rate_limits (ip_hash, action_type, window_start);

-- 回数制限: 確認と記録を1つの処理にする(同時アクセスでも上限を超えない)
create or replace function public.consume_rate_limit(
  p_action text, p_ip_hash text, p_user_agent_hash text, p_guest_key text,
  p_max int, p_window_seconds int
) returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_action || ':' || p_ip_hash, 0));
  if (select count(*) from public.rate_limits
      where ip_hash = p_ip_hash and action_type = p_action
        and window_start >= now() - make_interval(secs => p_window_seconds)) >= p_max then
    return false;
  end if;
  insert into public.rate_limits (action_type, ip_hash, user_agent_hash, guest_key, window_start)
  values (p_action, p_ip_hash, p_user_agent_hash, p_guest_key, now());
  return true;
end $$;

-- 「怖かった」: 公開中の対象だけ。重複確認と件数加算をまとめて行う
create or replace function public.add_experience_reaction(
  p_target_type text, p_target_id uuid, p_guest_key text,
  p_ip_hash text, p_user_agent_hash text
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v_count int;
begin
  if p_target_type = 'experience' then
    perform 1 from public.experiences
      where id = p_target_id and status = 'published' for update;
  elsif p_target_type = 'comment' then
    perform 1 from public.experience_comments c
      join public.experiences e on e.id = c.experience_id
      where c.id = p_target_id and c.status = 'published' and e.status = 'published'
      for update of c;
  end if;
  if not found then return jsonb_build_object('result', 'not_found'); end if;

  insert into public.experience_reactions
    (target_type, target_id, reaction_type, guest_key, ip_hash, user_agent_hash)
  values (p_target_type, p_target_id, 'scary', p_guest_key, p_ip_hash, p_user_agent_hash)
  on conflict do nothing;
  if not found then return jsonb_build_object('result', 'duplicate'); end if;

  if p_target_type = 'experience' then
    update public.experiences set like_count = like_count + 1
      where id = p_target_id returning like_count into v_count;
  else
    update public.experience_comments set like_count = like_count + 1
      where id = p_target_id returning like_count into v_count;
  end if;
  return jsonb_build_object('result', 'ok', 'like_count', v_count);
end $$;

-- 通報: 公開中の対象だけ。重複通報では件数を増やさない
create or replace function public.add_experience_report(
  p_target_type text, p_target_id uuid, p_reason text, p_detail text,
  p_guest_key text, p_ip_hash text, p_user_agent_hash text
) returns jsonb language plpgsql security invoker set search_path = '' as $$
begin
  if p_target_type = 'experience' then
    perform 1 from public.experiences
      where id = p_target_id and status = 'published' for update;
  elsif p_target_type = 'comment' then
    perform 1 from public.experience_comments c
      join public.experiences e on e.id = c.experience_id
      where c.id = p_target_id and c.status = 'published' and e.status = 'published'
      for update of c;
  end if;
  if not found then return jsonb_build_object('result', 'not_found'); end if;

  insert into public.experience_reports
    (target_type, target_id, reason, detail, guest_key, ip_hash, user_agent_hash)
  values (p_target_type, p_target_id, p_reason, p_detail, p_guest_key, p_ip_hash, p_user_agent_hash)
  on conflict do nothing;
  if not found then return jsonb_build_object('result', 'duplicate'); end if;

  if p_target_type = 'experience' then
    update public.experiences set report_count = report_count + 1 where id = p_target_id;
  else
    update public.experience_comments set report_count = report_count + 1 where id = p_target_id;
  end if;
  return jsonb_build_object('result', 'ok');
end $$;

-- 記事コメントのグッド: 承認済みだけ。押す/取り消すと件数更新をまとめて行う
create or replace function public.toggle_comment_like(p_comment_id uuid, p_user_key text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v_count int; v_liked boolean;
begin
  perform 1 from public.comments where id = p_comment_id and is_approved for update;
  if not found then return jsonb_build_object('result', 'not_found'); end if;

  delete from public.comment_likes where comment_id = p_comment_id and user_key = p_user_key;
  v_liked := not found;
  if v_liked then
    insert into public.comment_likes (comment_id, user_key) values (p_comment_id, p_user_key);
  end if;
  update public.comments
    set good_count = greatest(good_count + case when v_liked then 1 else -1 end, 0)
    where id = p_comment_id returning good_count into v_count;
  return jsonb_build_object('result', 'ok', 'liked', v_liked, 'good_count', v_count);
end $$;

-- 新しい関数は既定で anon も実行できるため、必ず取り消す
revoke all on function
  public.consume_rate_limit(text,text,text,text,int,int),
  public.add_experience_reaction(text,uuid,text,text,text),
  public.add_experience_report(text,uuid,text,text,text,text,text),
  public.toggle_comment_like(uuid,text)
  from public, anon, authenticated;
grant execute on function
  public.consume_rate_limit(text,text,text,text,int,int),
  public.add_experience_reaction(text,uuid,text,text,text),
  public.add_experience_report(text,uuid,text,text,text,text,text),
  public.toggle_comment_like(uuid,text)
  to service_role;

commit;
