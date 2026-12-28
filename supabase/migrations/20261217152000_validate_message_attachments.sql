begin;

create or replace function
  public.validate_message_attachment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner text;
  v_size bigint;
  v_mime text;
begin

  -- Text-only messages require no storage lookup.

  if new.attachment_path is null then

    if new.attachment_type is not null
      or new.attachment_name is not null then

      raise exception 'Invalid attachment metadata'
        using errcode = '23514';

    end if;

    return new;

  end if;


  -- Validate the attachment location.

  if array_length(
      string_to_array(new.attachment_path, '/'), 1
    ) is distinct from 3

    or split_part(new.attachment_path, '/', 1)
      is distinct from new.client_user_id::text

    or split_part(new.attachment_path, '/', 2)
      is distinct from new.sender_id::text

    or split_part(new.attachment_path, '/', 3)
      !~ '^[a-zA-Z0-9._-]+$'

    or split_part(new.attachment_path, '/', 3)
      in ('.', '..')

  then

    raise exception 'Invalid attachment location'
      using errcode = '23514';

  end if;


  -- Retrieve the actual storage object metadata.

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
    and o.name = new.attachment_path;


  -- The object must exist.

  if not found then

    raise exception 'Attachment does not exist'
      using errcode = '23514';

  end if;


  -- The sender must own the uploaded object.

  if v_owner is distinct from new.sender_id::text then

    raise exception 'Invalid attachment ownership'
      using errcode = '42501';

  end if;


  -- Reject missing or invalid storage metadata.

  if v_size is null
    or v_size <= 0
    or v_mime is null then

    raise exception 'Invalid attachment metadata'
      using errcode = '23514';

  end if;


  -- Enforce attachment-specific restrictions.

  case new.attachment_type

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

        raise exception 'Unsupported image or size limit exceeded'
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

        raise exception 'Unsupported video or size limit exceeded'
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

        raise exception 'Unsupported file or size limit exceeded'
          using errcode = '23514';

      end if;


    else

      raise exception 'Invalid attachment type'
        using errcode = '23514';

  end case;

  return new;

end;
$$;

revoke all on function
  public.validate_message_attachment()
from public, anon, authenticated;

drop trigger if exists
  validate_message_attachment
on public.messages;

create trigger validate_message_attachment
before insert on public.messages
for each row
execute function public.validate_message_attachment();

commit;