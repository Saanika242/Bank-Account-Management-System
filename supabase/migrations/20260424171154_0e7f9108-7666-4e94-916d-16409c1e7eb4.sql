CREATE OR REPLACE FUNCTION public.admin_decide_request(_request_id uuid, _approve boolean)
RETURNS service_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  req public.service_requests;
  acc public.bank_accounts;
begin
  if not public.has_role(auth.uid(),'admin') then raise exception 'Admins only'; end if;

  select * into req
  from public.service_requests
  where id = _request_id
  for update;

  if not found then
    raise exception 'Request not found';
  end if;

  if req.status <> 'pending'::public.request_status then
    raise exception 'Already decided';
  end if;

  update public.service_requests
    set status = (
      case
        when _approve then 'approved'::public.request_status
        else 'rejected'::public.request_status
      end
    ),
        decided_by = auth.uid(),
        decided_at = now()
    where id = req.id
    returning * into req;

  if _approve then
    if req.kind = 'loan' and req.amount is not null and req.amount > 0 then
      select * into acc from public.bank_accounts where id = req.account_id for update;
      update public.bank_accounts set balance = balance + req.amount where id = acc.id;
      insert into public.transactions(account_id, kind, amount, balance_after, note)
      values (
        acc.id,
        'loan_credit'::public.tx_kind,
        req.amount,
        acc.balance + req.amount,
        'Loan disbursement #' || substr(req.id::text,1,8)
      );
    elsif req.kind = 'close_account' then
      update public.bank_accounts
      set status = 'closed'::public.account_status,
          closed_at = now()
      where id = req.account_id;
    end if;
  end if;

  insert into public.audit_log(actor_id, action, target, details)
  values (
    auth.uid(),
    'request_' || (case when _approve then 'approved' else 'rejected' end),
    req.id::text,
    jsonb_build_object('kind', req.kind, 'amount', req.amount)
  );

  return req;
end
$function$;