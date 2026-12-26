import React, { useMemo, useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Block } from './admin-kit';
import { Busy, ErrorBox, Field, SelectField, useQuery } from './shared';
import { boot, request } from '@/lib/api';

const stageLabels: any = {
  official: 'Lista oficial',
  photographed: 'Fotografados',
  enrolled: 'Inscritos',
  authorized: 'Autorizados',
  packages: 'Pacotes',
  wristbands_released: 'Pulseiras liberadas',
  wristbands_picked_up: 'Pulseiras retiradas',
};
const pendencyLabels: any = {
  not_photographed: 'Não fotografados',
  not_enrolled: 'Na lista oficial, sem inscrição',
  not_authorized: 'Inscritos sem autorização confirmada',
  without_package: 'Autorizados sem pacote de fotos',
  wristband_not_released: 'Autorizados aguardando sincronização da pulseira',
  wristband_not_picked_up: 'Pulseiras não retiradas',
};
function downloadCsv(name: string, rows: any[]) {
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))],
    esc = (v: any) => '"' + String(v ?? '').replaceAll('"', '""') + '"',
    csv = [keys.join(';'), ...rows.map((r) => keys.map((k) => esc(r[k])).join(';'))].join('\n'),
    url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
function Filters({ catalog, school, setSchool, cls, setCls }: any) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <SelectField
        label="Escola"
        name="ops_school"
        value={school}
        onChange={(e: any) => {
          setSchool(e.target.value);
          setCls('');
        }}
      >
        <option value="">Todas as escolas</option>
        {catalog.schools.map((s: any) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </SelectField>
      <SelectField label="Turma" name="ops_class" value={cls} onChange={(e: any) => setCls(e.target.value)}>
        <option value="">Todas as turmas</option>
        {catalog.classes
          .filter((c: any) => !school || String(c.school_id) === school)
          .map((c: any) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
      </SelectField>
    </div>
  );
}

export function GraduationOps({ catalog, can, notify }: any) {
  const [tab, setTab] = useState('funnel'),
    [version, refresh] = useState(0),
    [school, setSchool] = useState(''),
    [cls, setCls] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const funnel = useQuery('graduation_funnel', {}, false, version, tab === 'funnel'),
    wristbands = useQuery(
      'wristband_list',
      { school_id: school, class_id: cls },
      false,
      version,
      tab === 'wristbands',
    ),
    official = useQuery(
      'official_students_list',
      { school_id: school, class_id: cls },
      false,
      version,
      tab === 'official',
    ),
    config = useQuery('wristband_config', {}, false, version, tab === 'config' && boot.user.role === 'admin'),
    queue = useQuery('whatsapp_queue_list', {}, false, version, tab === 'config' && boot.user.role === 'admin');
  async function run(action: string, data: any) {
    setBusy(true);
    setError('');
    try {
      const r = await request(action, data);
      notify(r.message || 'Atualizado.');
      refresh((v) => v + 1);
      return r;
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      {error && <ErrorBox message={error} />}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Funil e pulseiras">
        {[
          ['funnel', 'Funil por escola/turma'],
          ['wristbands', 'Pulseiras'],
          ['official', 'Lista oficial e plaquinhas'],
          ...(boot.user.role === 'admin' ? [['config', 'Prazos, retirada e WhatsApp']] : []),
        ].map(([id, label]) => (
          <Button key={id} role="tab" aria-selected={tab === id} variant={tab === id ? 'default' : 'outline'} onClick={() => setTab(id)}>
            {label}
          </Button>
        ))}
      </div>
      <Filters catalog={catalog} school={school} setSchool={setSchool} cls={cls} setCls={setCls} />
      {tab === 'funnel' && (
        <Funnel state={funnel} school={school} cls={cls} />
      )}
      {tab === 'wristbands' && (
        <Wristbands state={wristbands} run={run} busy={busy} can={can} />
      )}
      {tab === 'official' && (
        <Official state={official} catalog={catalog} cls={cls} setCls={setCls} run={run} busy={busy} />
      )}
      {tab === 'config' && boot.user.role === 'admin' && (
        <Config state={config} queue={queue} run={run} busy={busy} />
      )}
    </div>
  );
}

function Funnel({ state, school, cls }: any) {
  const [pendency, setPendency] = useState('not_authorized');
  if (state.loading) return <Busy />;
  if (state.error) return <ErrorBox message={state.error} />;
  const d = state.data,
    rows = d.classes.filter(
      (r: any) => (!school || String(r.school_id) === school) && (!cls || String(r.class_id) === cls),
    ),
    pending = (d.pendencies[pendency] || []).filter(
      (r: any) => (!school || String(r.school_id) === school) && (!cls || String(r.class_id) === cls),
    );
  return (
    <div className="space-y-5">
      <Block title="Funil da temporada">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Object.entries(stageLabels).map(([key, label]: any) => (
            <div key={key} className="rounded-xl border p-4">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="mt-1 text-2xl font-semibold">{d.totals[key] ?? 0}</p>
              {d.totals.conversions[key] != null && (
                <p className="text-xs text-muted-foreground">{d.totals.conversions[key]}% da etapa anterior</p>
              )}
            </div>
          ))}
          <div className="rounded-xl border border-dashed p-4">
            <p className="text-xs text-muted-foreground">Baile</p>
            <p className="mt-1 font-semibold">Não configurado</p>
            <p className="text-xs text-muted-foreground">Sem dados neste sistema.</p>
          </div>
        </div>
      </Block>
      <Block title="Por turma">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead><tr>{['Escola','Turma',...Object.values(stageLabels)].map((h:any)=><th key={h} className="border-b p-2">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r: any) => (
                <tr key={r.class_id}>
                  <td className="border-b p-2">{r.school_name}</td>
                  <td className="border-b p-2">{r.class_name}</td>
                  {Object.keys(stageLabels).map((key) => (
                    <td key={key} className="border-b p-2">
                      {r.stages[key] ?? 0}
                      {r.stages.conversions[key] != null && <span className="block text-xs text-muted-foreground">{r.stages.conversions[key]}%</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <p className="text-sm text-muted-foreground">Nenhuma turma neste filtro.</p>}
      </Block>
      <Block title="Pendências nominais para cobrar">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <SelectField label="Tipo de pendência" name="pendency" value={pendency} onChange={(e:any)=>setPendency(e.target.value)}>
              {Object.entries(pendencyLabels).map(([id,label]:any)=><option key={id} value={id}>{label} ({d.pendencies[id]?.length || 0})</option>)}
            </SelectField>
          </div>
          <Button variant="outline" disabled={!pending.length} onClick={() => downloadCsv('pendencias-' + pendency + '.csv', pending)}>
            Exportar CSV
          </Button>
        </div>
        <ul className="divide-y text-sm">
          {pending.slice(0, 200).map((r: any, i: number) => (
            <li key={(r.id || r.name) + '-' + i} className="flex flex-wrap justify-between gap-2 py-2">
              <span>{r.name}</span>
              <span className="text-muted-foreground">{r.school_name} · {r.class_name}{r.guardian_whatsapp ? ' · ' + r.guardian_whatsapp : ''}</span>
            </li>
          ))}
        </ul>
        {pending.length > 200 && <p className="text-xs">Mostrando 200; exporte o CSV para a lista completa.</p>}
        {!pending.length && <p className="text-sm text-emerald-700">Nenhuma pendência neste filtro.</p>}
      </Block>
    </div>
  );
}

function Wristbands({ state, run, busy, can }: any) {
  const [selected, setSelected] = useState<number[]>([]),
    [q, setQ] = useState(''),
    [status, setStatus] = useState('');
  if (state.loading) return <Busy />;
  if (state.error) return <ErrorBox message={state.error} />;
  const d = state.data,
    rows = d.rows.filter(
      (r: any) =>
        (!q || r.student.name.toLowerCase().includes(q.toLowerCase())) &&
        (!status || r.status === status || r.message_status === status),
    ),
    toggle = (id: number) => setSelected(selected.includes(id) ? selected.filter((v) => v !== id) : [...selected, id]);
  return (
    <div className="space-y-5">
      {!d.config.wristband_pickup_location && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">
          <strong>TODO:</strong> configure o local de retirada. As mensagens ficam guardadas como
          pendentes de configuração e não são enviadas sem essa informação.
        </p>
      )}
      <Block title="Pulseiras gratuitas">
        <p className="text-sm text-muted-foreground">
          Liberadas automaticamente após autorização aceita. {d.totals.released} liberadas ·{' '}
          {d.totals.picked_up} retiradas · {d.totals.pending_pickup} pendentes ·{' '}
          {d.totals.payment_due} com pagamento devido por prazo · {d.totals.queued} WhatsApp na fila.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Buscar aluno" name="wristband_q" required={false} value={q} onChange={(e:any)=>setQ(e.target.value)} />
          <SelectField label="Situação" name="wristband_status" value={status} onChange={(e:any)=>setStatus(e.target.value)}>
            <option value="">Todas</option>
            <option value="ready">Liberada</option>
            <option value="picked_up">Retirada</option>
            <option value="expired_paid">Prazo vencido / paga</option>
            <option value="pending_configuration">WhatsApp pendente de configuração</option>
            <option value="queued">WhatsApp na fila</option>
          </SelectField>
          <div className="flex items-end">
            <Button variant="outline" disabled={busy} onClick={() => run('wristband_sync', {})}>
              Sincronizar autorizados
            </Button>
          </div>
        </div>
        {can('guests', true) && (
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy || !selected.length} onClick={() => run('wristband_pickup', { ids: JSON.stringify(selected) })}>
              Marcar retirada dos selecionados ({selected.length})
            </Button>
            <Button variant="outline" disabled={busy || !selected.length} onClick={() => run('wristband_paid', { ids: JSON.stringify(selected) })}>
              Registrar pagamento dos pais
            </Button>
          </div>
        )}
        <div className="space-y-3">
          {rows.map((r: any) => (
            <article key={r.id} className="rounded-xl border p-4">
              <div className="flex flex-wrap items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5"
                  aria-label={'Selecionar ' + r.student.name}
                  checked={selected.includes(r.id)}
                  onChange={() => toggle(r.id)}
                />
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold">{r.student.name}</h3>
                  <p className="text-xs text-muted-foreground">
                    {r.student.school_name} · {r.student.class_name} · WhatsApp: {r.message_status}
                    {r.pickup_deadline ? ' · prazo ' + new Date(r.pickup_deadline).toLocaleString('pt-BR') : ''}
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-3">
                    {r.holders.map((h: any) => (
                      <div key={h.holder} className="rounded-lg bg-slate-50 p-3 text-sm">
                        <strong>{h.holder}</strong>
                        <p className="break-all text-xs">{h.code}</p>
                        <p className="text-xs">{h.picked_up_at ? 'Retirada' : h.payment_due ? 'Prazo vencido: pagamento devido' : 'Liberada'}</p>
                        {can('guests', true) && !h.picked_up_at && (
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => run('wristband_pickup', { ids: JSON.stringify([r.id]), holder: h.holder })}>
                            Marcar retirada
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
                {can('guests', true) && (
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => run('wristband_whatsapp_resend', { student_id: r.student.id })}>
                    Reenviar WhatsApp
                  </Button>
                )}
              </div>
            </article>
          ))}
          {!rows.length && <p className="text-sm text-muted-foreground">Nenhuma pulseira neste filtro. Use “Sincronizar autorizados” para registros antigos.</p>}
        </div>
      </Block>
    </div>
  );
}

function Official({ state, catalog, cls, setCls, run, busy }: any) {
  const [names, setNames] = useState(''),
    [selected, setSelected] = useState<number[]>([]),
    [editing, setEditing] = useState<any>(null);
  if (state.loading) return <Busy />;
  if (state.error) return <ErrorBox message={state.error} />;
  const rows = state.data.rows,
    toggle = (id:number)=>setSelected(selected.includes(id)?selected.filter(v=>v!==id):[...selected,id]),
    printPlaquinhas = () => {
      const w = window.open('', '_blank');
      if (!w) return;
      const esc = (v:string)=>v.replace(/[&<>"]/g,(c)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c] as string));
      w.document.write('<title>Plaquinhas</title><style>body{font-family:Arial}.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.card{border:2px solid #111;padding:28px;text-align:center;break-inside:avoid}h1{font-size:30px;margin:0}p{font-size:20px}</style><div class="grid">' +
        rows.map((r:any)=>`<section class="card"><h1>${esc(r.name)}</h1><p>${esc(r.class_name)} · ${esc(r.school_name)}</p></section>`).join('') + '</div>');
      w.document.close();
      w.print();
    };
  return (
    <div className="space-y-5">
      <Block title="Importar lista oficial da turma">
        <p className="text-sm text-muted-foreground">
          Cole um nome por linha ou envie CSV. A mesma lista gera as plaquinhas com nome e série
          para a foto de identificação; depois marque quem já fez a foto oficial sem plaquinha.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField label="Turma da lista" name="official_class" value={cls} onChange={(e:any)=>setCls(e.target.value)}>
            <option value="">Selecione a turma</option>
            {catalog.classes.map((c:any)=><option key={c.id} value={c.id}>{catalog.schools.find((s:any)=>s.id===c.school_id)?.name} · {c.name}</option>)}
          </SelectField>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="official_csv">Arquivo CSV</label>
            <Input id="official_csv" type="file" accept=".csv,.txt" onChange={async(e:any)=>{const f=e.target.files?.[0]; if(f) setNames(await f.text());}} />
          </div>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor="official_names">Nomes dos alunos</label>
          <Textarea id="official_names" rows={7} value={names} onChange={(e:any)=>setNames(e.target.value)} placeholder={'Um nome por linha'} />
        </div>
        <Button disabled={busy || !cls || !names.trim()} onClick={async()=>{await run('official_students_import',{class_id:cls,names}); setNames('');}}>
          Importar sem duplicar
        </Button>
      </Block>
      <Block title="Lista oficial e fotografados">
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy || !selected.length} onClick={()=>run('official_photographed_batch',{ids:JSON.stringify(selected),photographed:'1'})}>
            Marcar fotografados ({selected.length})
          </Button>
          <Button variant="outline" disabled={!rows.length} onClick={printPlaquinhas}>Imprimir plaquinhas</Button>
          <Button variant="outline" disabled={!rows.length} onClick={()=>downloadCsv('plaquinhas.csv', state.data.plaquinhas)}>CSV das plaquinhas</Button>
        </div>
        <ul className="divide-y text-sm">
          {rows.map((r:any)=>(
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
              <input type="checkbox" className="h-5 w-5" aria-label={'Selecionar '+r.name} checked={selected.includes(r.id)} onChange={()=>toggle(r.id)} />
              <div className="min-w-0 flex-1">
                {editing?.id===r.id ? (
                  <Input aria-label="Nome do aluno" value={editing.name} onChange={(e:any)=>setEditing({...editing,name:e.target.value})} />
                ) : <strong>{r.name}</strong>}
                <p className="text-xs text-muted-foreground">{r.school_name} · {r.class_name} · {r.enrolled?'inscrito':'sem inscrição'} · {r.photographed?'fotografado':'não fotografado'}</p>
              </div>
              {editing?.id===r.id ? (
                <Button size="sm" disabled={busy} onClick={async()=>{await run('official_student_save',{id:r.id,class_id:r.class_id,name:editing.name});setEditing(null);}}>Salvar</Button>
              ) : (
                <Button size="sm" variant="outline" onClick={()=>setEditing(r)}>Editar</Button>
              )}
              <Button size="sm" variant="ghost" disabled={busy} onClick={()=>run('official_student_delete',{id:r.id})}>Remover</Button>
            </li>
          ))}
        </ul>
        {!rows.length && <p className="text-sm text-muted-foreground">Nenhum nome na lista oficial deste filtro.</p>}
      </Block>
    </div>
  );
}

function Config({ state, queue, run, busy }: any) {
  const [values, setValues] = useState<any>(null);
  const config = values || state.data?.config || {};
  if (state.loading) return <Busy />;
  if (state.error) return <ErrorBox message={state.error} />;
  const field = (key:string,label:string,type='text') => (
    <div className="space-y-2" key={key}>
      <label className="text-sm font-medium" htmlFor={'cfg-'+key}>{label}</label>
      <Input id={'cfg-'+key} type={type} value={config[key] || ''} onChange={(e:any)=>setValues({...config,[key]:e.target.value})} />
    </div>
  );
  return (
    <div className="space-y-5">
      <Block title="Retirada das pulseiras e prazos públicos">
        <p className="text-sm text-muted-foreground">
          Sem local de retirada, a mensagem fica pendente de configuração. Com local preenchido,
          ela entra na fila de WhatsApp. O provedor oficial ainda não está configurado, então
          enfileirar não significa enviado.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {field('wristband_pickup_location','Local de retirada das pulseiras *')}
          {field('wristband_pickup_hours','Horário de retirada')}
          {field('wristband_pickup_deadline','Prazo de retirada gratuita','datetime-local')}
          {field('help_whatsapp','WhatsApp de ajuda','tel')}
          {field('registration_opens_at','Abertura das inscrições','datetime-local')}
          {field('registration_deadline','Prazo das inscrições','datetime-local')}
          {field('authorization_opens_at','Abertura das autorizações','datetime-local')}
          {field('authorization_deadline','Prazo das autorizações','datetime-local')}
          {field('contracts_opens_at','Abertura das fotos','datetime-local')}
          {field('contracts_deadline','Prazo das fotos','datetime-local')}
          {field('guests_opens_at','Abertura dos convidados','datetime-local')}
          {field('guests_deadline','Prazo dos convidados','datetime-local')}
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor="cfg-template">Modelo da mensagem de WhatsApp</label>
          <Textarea id="cfg-template" rows={5} value={config.wristband_message_template || ''} onChange={(e:any)=>setValues({...config,wristband_message_template:e.target.value})} />
          <p className="text-xs text-muted-foreground">Variáveis: {'{ALUNO} {RESPONSAVEL} {ESCOLA} {TURMA} {LOCAL} {HORARIO} {PRAZO} {ANO}'}</p>
        </div>
        <Button disabled={busy} onClick={()=>run('wristband_config_save', config)}>Salvar e liberar fila</Button>
      </Block>
      <Block title="Fila de WhatsApp">
        {queue.loading ? <Busy /> : queue.error ? <ErrorBox message={queue.error} /> : (
          <>
            <p className="text-sm text-muted-foreground">{queue.data.note}</p>
            <ul className="divide-y text-sm">
              {queue.data.rows.slice(0,100).map((r:any)=>(
                <li key={r.id} className="space-y-1 py-3">
                  <strong>{r.student_name}</strong> · {r.status} · {r.to || 'sem telefone'}
                  <p className="whitespace-pre-wrap text-muted-foreground">{r.body}</p>
                </li>
              ))}
            </ul>
            {!queue.data.rows.length && <p className="text-sm">Nenhuma mensagem na fila.</p>}
          </>
        )}
      </Block>
    </div>
  );
}
