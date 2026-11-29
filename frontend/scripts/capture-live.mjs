import { mkdirSync, writeFileSync } from 'node:fs';
const BASE = process.env.VITE_API_URL ?? 'http://localhost:8000';
const OUT = new URL('../src/api/__captured__/', import.meta.url);
mkdirSync(OUT, { recursive: true });

async function call(name, method, path, user, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(user ? { 'X-User': user } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = text; }
  writeFileSync(new URL(`${name}.json`, OUT), JSON.stringify({ status: res.status, body: json }, null, 2));
  console.log(res.status, method, path, 'as', user ?? '-');
  return json;
}

async function main() {
  const emps = await call('employees', 'GET', '/api/employees');
  const conf = emps.find(e => e.clearance === 'Confidential' && e.role === 'Manager') ?? emps.find(e => e.clearance === 'Confidential');
  const internal = emps.find(e => e.clearance === 'Internal' && e.role !== 'Manager') ?? emps[0];

  if (!conf || !internal) {
    console.error('Could not find suitable test users');
    process.exit(1);
  }

  console.log('Confidential user:', conf.employee_id);
  console.log('Internal user:', internal.employee_id);

  await call('health', 'GET', '/api/health');
  await call('org_summary', 'GET', '/api/org/summary', conf.employee_id);
  await call('dashboard', 'GET', '/api/dashboard', conf.employee_id);
  const list = await call('decisions_list_conf', 'GET', '/api/decisions', conf.employee_id);
  await call('decisions_list_internal', 'GET', '/api/decisions', internal.employee_id);

  const rows = Array.isArray(list) ? list : [];
  const pick = p => rows.find(p);

  for (const [tag, d] of [
    ['internal', pick(d => d.status === 'Approved' && d.visibility === 'Internal')],
    ['confidential', pick(d => d.status === 'Approved' && d.visibility === 'Confidential')],
    ['draft', pick(d => d.status === 'Draft')]
  ]) {
    if (!d) continue;
    const id = d.decision_id;
    await call(`detail_${tag}_as_conf`, 'GET', `/api/decisions/${id}`, conf.employee_id);
    await call(`detail_${tag}_as_internal`, 'GET', `/api/decisions/${id}`, internal.employee_id);
    await call(`preview_${tag}`, 'GET', `/api/decisions/${id}/preview`, conf.employee_id);
    await call(`audit_${tag}_as_internal`, 'GET', `/api/audit?decision_id=${id}`, internal.employee_id);
    await call(`notifications_${tag}_all`, 'GET', `/api/notifications?mine=false&decision_id=${id}`, conf.employee_id);
    await call(`acks_${tag}`, 'GET', `/api/decisions/${id}/acknowledgements`, conf.employee_id);
    await call(`explain_${tag}_as_internal`, 'POST', `/api/decisions/${id}/explain`, internal.employee_id);
    if (tag === 'internal') await call('graph_as_internal', 'GET', `/api/programs/${d.program_id}/graph`, internal.employee_id);
  }

  await call('notifications_mine', 'GET', '/api/notifications?mine=true', internal.employee_id);
  await call('interpret_ok', 'POST', '/api/decisions/interpret', conf.employee_id, { text: 'Suspend: Security review for program 08; move milestone by 5 working days.' });
  await call('interpret_unclear', 'POST', '/api/decisions/interpret', conf.employee_id, { text: 'We should delay things' });
}

main().catch(e => { console.error(e); process.exit(1); });
