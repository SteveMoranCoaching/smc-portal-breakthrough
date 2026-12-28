begin;

alter table public.messages
add column if not exists attachments jsonb
not null default '[]'::jsonb;


alter table public.messages
add constraint messages_attachments_array_check
check (
  jsonb_typeof(attachments) = 'array'
  and jsonb_array_length(attachments) <= 10
);


-- Shared validation for individual attachments.

create or replace function public.validate_message_attachment_item(
  p_client_user_id uuid,
  p_sender_id uuid,
  p_path text,
  p_type text,
  p_name text,
  p_expected_size bigint default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$

declare
  v_owner text;
  v_size bigint;
  v_mime text;

begin

  if p_path is null
    or array_length(
      string_to_array(p_path, '/'), 1
    ) is distinct from 3
    or split_part(p_path, '/', 1)
      is distinct from p_client_user_id::text
    or split_part(p_path, '/', 2)
      is distinct from p_sender_id::text
    or split_part(p_path, '/', 3)
      !~ '^[a-zA-Z0-9._-]+$'
    or split_part(p_path, '/', 3)
      in ('.', '..')
  then
    raise exception 'Invalid attachment location'
      using errcode = '23514';
  end if;


  select
    o.owner_id::text,
    (o.metadata ->> 'size')::bigint,
    lower(o.metadata ->> 'mimetype')
  into
    v_owner,
    v_size,
    v_mime
  from storage.objects o
  where o.bucket_id = 'message-attachments'
    and o.name = p_path;


  if not found then
    raise exception 'Attachment does not exist'
      using errcode = '23514';
  end if;


  if v_owner is distinct from p_sender_id::text then
    raise exception 'Invalid attachment ownership'
      using errcode = '42501';
  end if;


  if v_size is null
    or v_size <= 0
    or v_mime is null
  then
    raise exception 'Invalid attachment metadata'
      using errcode = '23514';
  end if;


  if p_expected_size is not null
    and p_expected_size is distinct from v_size
  then
    raise exception 'Attachment size mismatch'
      using errcode = '23514';
  end if;


  case p_type

    when 'image' then

      if v_size > 20 * 1024 * 1024
        or v_mime not in (
          'image/jpeg',
          'image/png',
          'image/webp',
          'image/gif',
          'image/heic',
          'image/heif',
          'image/avif'
        )
      then
        raise exception
          'Unsupported image or size limit exceeded'
          using errcode = '23514';
      end if;


    when 'video' then

      if v_size > 500 * 1024 * 1024
        or v_mime not in (
          'video/mp4',
          'video/quicktime',
          'video/webm',
          'video/x-m4v'
        )
      then
        raise exception
          'Unsupported video or size limit exceeded'
          using errcode = '23514';
      end if;


    when 'file' then

      if v_size > 50 * 1024 * 1024
        or v_mime not in (
          'application/pdf',
          'text/plain',
          'text/csv',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.ms-excel',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )
      then
        raise exception
          'Unsupported file or size limit exceeded'
          using errcode = '23514';
      end if;


    else

      raise exception 'Invalid attachment type'
        using errcode = '23514';

  end case;

end;

$function$;


revoke all on function
public.validate_message_attachment_item(
  uuid, uuid, text, text, text, bigint
)
from public, anon, authenticated, service_role;


-- Replace the existing insert validator.

create or replace function
public.validate_message_attachment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$

declare
  v_item jsonb;
  v_first jsonb;
  v_path text;
  v_type text;
  v_name text;
  v_size bigint;

begin

  if jsonb_typeof(new.attachments)
    is distinct from 'array'
  then
    raise exception 'Invalid attachment array'
      using errcode = '23514';
  end if;


  if jsonb_array_length(new.attachments) > 10 then
    raise exception 'Maximum 10 attachments per message'
      using errcode = '23514';
  end if;


  -- Preserve the original single-attachment behaviour.

  if jsonb_array_length(new.attachments) = 0 then

    if new.attachment_path is null then

      if new.attachment_type is not null
        or new.attachment_name is not null
      then
        raise exception 'Invalid attachment metadata'
          using errcode = '23514';
      end if;

      return new;

    end if;


    perform public.validate_message_attachment_item(
      new.client_user_id,
      new.sender_id,
      new.attachment_path,
      new.attachment_type,
      new.attachment_name,
      null
    );

    return new;

  end if;


  -- Validate every attachment in the group.

  for v_item in
    select value
    from jsonb_array_elements(new.attachments)
  loop

    if jsonb_typeof(v_item)
      is distinct from 'object'
    then
      raise exception 'Invalid attachment entry'
        using errcode = '23514';
    end if;


    if exists (
      select 1
      from jsonb_object_keys(v_item) as field(key)
      where field.key not in (
        'path',
        'type',
        'name',
        'size'
      )
    ) then
      raise exception 'Unsupported attachment field'
        using errcode = '23514';
    end if;


    if jsonb_typeof(v_item -> 'path')
        is distinct from 'string'
      or jsonb_typeof(v_item -> 'type')
        is distinct from 'string'
      or jsonb_typeof(v_item -> 'name')
        is distinct from 'string'
      or jsonb_typeof(v_item -> 'size')
        is distinct from 'number'
    then
      raise exception 'Invalid attachment metadata'
        using errcode = '23514';
    end if;


    v_path := v_item ->> 'path';
    v_type := v_item ->> 'type';
    v_name := v_item ->> 'name';


    if nullif(trim(v_name), '') is null
      or char_length(v_name) > 255
      or v_name ~ '[[:cntrl:]]'
    then
      raise exception 'Invalid attachment name'
        using errcode = '23514';
    end if;


    if (v_item ->> 'size') !~ '^[0-9]+$'
    then
      raise exception 'Invalid attachment size'
        using errcode = '23514';
    end if;


    v_size := (v_item ->> 'size')::bigint;


    perform public.validate_message_attachment_item(
      new.client_user_id,
      new.sender_id,
      v_path,
      v_type,
      v_name,
      v_size
    );

  end loop;


  -- Prevent duplicate files within the same message.

  if exists (
    select 1
    from jsonb_array_elements(new.attachments) as item
    group by item ->> 'path'
    having count(*) > 1
  ) then
    raise exception 'Duplicate message attachment'
      using errcode = '23514';
  end if;


  -- Maintain legacy attachment fields.

  v_first := new.attachments -> 0;


  if (
    new.attachment_path is not null
    and new.attachment_path
      is distinct from v_first ->> 'path'
  ) or (
    new.attachment_type is not null
    and new.attachment_type
      is distinct from v_first ->> 'type'
  ) or (
    new.attachment_name is not null
    and new.attachment_name
      is distinct from v_first ->> 'name'
  ) then
    raise exception 'Conflicting attachment metadata'
      using errcode = '23514';
  end if;


  new.attachment_path := v_first ->> 'path';
  new.attachment_type := v_first ->> 'type';
  new.attachment_name := v_first ->> 'name';


  return new;

end;

$function$;


revoke all on function
public.validate_message_attachment()
from public, anon, authenticated, service_role;


drop trigger if exists
validate_message_attachment
on public.messages;


create trigger validate_message_attachment
before insert on public.messages
for each row
execute function public.validate_message_attachment();


-- Prevent attachment replacement after message creation.
-- Ordinary read receipt updates remain unaffected.

create or replace function
public.protect_message_attachments()
returns trigger
language plpgsql
set search_path = ''
as $function$

begin

  if new.attachments
      is distinct from old.attachments
    or new.attachment_path
      is distinct from old.attachment_path
    or new.attachment_type
      is distinct from old.attachment_type
    or new.attachment_name
      is distinct from old.attachment_name
  then
    raise exception
      'Message attachments cannot be modified'
      using errcode = '42501';
  end if;

  return new;

end;

$function$;


revoke all on function
public.protect_message_attachments()
from public, anon, authenticated, service_role;


drop trigger if exists
protect_message_attachments
on public.messages;


create trigger protect_message_attachments
before update on public.messages
for each row
execute function public.protect_message_attachments();


commit;