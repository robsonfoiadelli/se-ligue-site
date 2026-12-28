import React, { useEffect, useMemo, useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Block } from './admin-kit';
import { useUnsaved } from './unsaved';
import { Busy, ErrorBox, Field, SelectField, useQuery } from './shared';
import { boot, money, request } from '@/lib/api';
import jsQR from 'jsqr';
import { SeasonFunnel, stageLabels, stageRatio } from './season-funnel';
const messageLabel = (status:string) => ({ pending_configuration:'Aguardando configuração', queued:'Na fila, aguardando envio', sending:'Enviando agora', missing_phone:'Sem telefone', not_queued:'Sem mensagem registrada', cancelled:'Cancelada', sent:'Aceita pela Meta, aguardando entrega', delivered:'Entregue', read:'Lida', opted_out:'Não enviada: pediu para parar', failed:'Falhou' } as Record<string,string>)[status] || 'Situação não identificada';
const eventLabel = (event:string) => ({ pre_registration:'Pré-cadastro pela plaquinha', student_completed:'Confirmação da inscrição do aluno', guardian_authorization:'Pedido de autorização ao responsável', authorization_confirmed:'Confirmação da autorização', wristband_pickup:'Retirada das pulseiras' } as Record<string,string>)[event] || 'Mensagem automática';
const queueDate = (value:string) => value ? new Date(value).toLocaleString('pt-BR', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' }) : 'sem data';

const pendencyLabels: any = {
  not_photographed: 'Não fotografados',
  not_enrolled: 'Na lista oficial, sem inscrição',
  pre_not_completed: 'Pré-cadastrados que não completaram o cadastro',
  not_authorized: 'Inscritos sem autorização confirmada',
  without_package: 'Autorizados sem pacote de fotos',
  wristband_not_released: 'Autorizados ainda sem pulseira liberada',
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

export function GraduationOps({ catalog, can, notify, mode }: any) {
  const [selectedTab, setTab] = useState('funnel'),
    [version, refresh] = useState(0),
    [school, setSchool] = useState(''),
    [cls, setCls] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const tab = mode === 'communication' ? 'communication' : mode === 'plaquinhas' ? 'plaquinhas' : selectedTab;
  const funnel = useQuery('graduation_funnel', {}, false, version, tab === 'funnel'),
    wristbands = useQuery(
      'wristband_list',
      { school_id: school, class_id: cls },
      false,
      version,
      tab === 'wristbands',
    ),
    plaquinhas = useQuery('plaquinha_list', {}, false, version, tab === 'plaquinhas'),
    official = useQuery(
      'official_students_list',
      { school_id: school, class_id: cls },
      false,
      version,
      tab === 'official',
    ),
    config = useQuery('wristband_config', {}, false, version, (tab === 'config' || tab === 'communication') && boot.user.role === 'admin'),
    queue = useQuery('whatsapp_queue_list', {}, false, version, tab === 'communication' && boot.user.role === 'admin');
  async function run(action: string, data: any, label?: string) {
    setBusy(true);
    setError('');
    try {
      const r = await request(action, data);
      notify(r.message || 'Atualizado.');
      refresh((v) => v + 1);
      return r;
    } catch (e: any) {
      setError(label ? `${label}: ${e.message}` : e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      {error && <ErrorBox message={error} />}
      {mode === 'plaquinhas' && <Button asChild variant="outline"><a href="#students">← Voltar aos alunos</a></Button>}
      {!mode && <><div className="sl-ops-tabs flex flex-wrap gap-2 rounded-xl border bg-white p-2" role="group" aria-label="Escolha o que deseja fazer">
        {[
          ['funnel', 'Acompanhar turmas'],
          ['wristbands', 'Retirada de pulseiras'],
          ...(can('students') ? [['plaquinhas', 'Pré-cadastro por QR Code']] : []),
          ['official', 'Lista oficial'],
          ...(boot.user.role === 'admin' ? [['config', 'Prazos e retirada']] : []),
        ].map(([id, label]) => (
          <Button key={id} aria-pressed={tab === id} variant={tab === id ? 'default' : 'outline'} onClick={() => setTab(id)}>
            {label}
          </Button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{({ funnel: "Acompanhe os números e encontre quem ainda precisa concluir uma etapa.", wristbands: "Localize o aluno e registre as retiradas das pulseiras.", plaquinhas: "Envie as fotos, confira os dados e libere o pré-cadastro.", official: "Use a lista quando a escola disponibilizar os nomes. Ela não é obrigatória.", config: "Defina os locais e prazos da temporada. Os textos das mensagens estão em WhatsApp." } as Record<string,string>)[tab]}</p></>}
      {tab === 'plaquinhas' ? (
        <div className="max-w-md">
          <SelectField label="Turma do próximo lote de fotos (opcional)" name="plaquinha_class" value={cls} onChange={(e:any)=>setCls(e.target.value)}>
            <option value="">Conferir em cada plaquinha</option>
            {catalog.classes.map((c:any)=><option key={c.id} value={c.id}>{catalog.schools.find((x:any)=>x.id===c.school_id)?.name} · {c.name}</option>)}
          </SelectField>
        </div>
      ) : tab !== 'config' && tab !== 'communication' && <Filters catalog={catalog} school={school} setSchool={setSchool} cls={cls} setCls={setCls} />}
      {tab === 'funnel' && (
        <Funnel state={funnel} school={school} cls={cls} />
      )}
      {tab === 'wristbands' && (
        <Wristbands state={wristbands} run={run} busy={busy} can={can} />
      )}
      {tab === 'plaquinhas' && (
        <Plaquinhas canWrite={can('students', true)} state={plaquinhas} catalog={catalog} cls={cls} run={run} busy={busy} refresh={refresh} notify={notify} setError={setError} />
      )}
      {tab === 'official' && (
        <Official state={official} catalog={catalog} cls={cls} setCls={setCls} run={run} busy={busy} />
      )}
      {(tab === 'config' || tab === 'communication') && boot.user.role === 'admin' && (
        <Config state={config} queue={queue} run={run} busy={busy} communication={tab === 'communication'} />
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
      <Block title="Como está a temporada (todas as escolas)">
        <SeasonFunnel totals={d.totals} meta={d.official_meta} season={d.season} />
      </Block>
      <Block title="Por turma">
        <details className="sl-disclosure"><summary>Ver indicadores por turma ({rows.length})</summary>
        <div className="overflow-x-auto pt-3">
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
                      {stageRatio(r.stages,key,!!r.stages.official) && <span className="block text-xs text-muted-foreground">{stageRatio(r.stages,key,!!r.stages.official)}</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </details>
        {!rows.length && <p className="text-sm text-muted-foreground">Nenhuma turma neste filtro.</p>}
      </Block>
      <Block title="Quem precisa de atenção">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <SelectField label="O que você quer resolver?" name="pendency" value={pendency} onChange={(e:any)=>setPendency(e.target.value)}>
              {Object.entries(pendencyLabels).map(([id,label]:any)=><option key={id} value={id}>{label} ({d.pendencies[id]?.length || 0})</option>)}
            </SelectField>
          </div>
          <Button variant="outline" disabled={!pending.length} onClick={() => downloadCsv('pendencias-' + pendency + '.csv', pending)}>
            Baixar lista (CSV)
          </Button>
        </div>
        <ul className="divide-y text-sm">
          {pending.slice(0, 200).map((r: any, i: number) => (
            <li key={(r.id || r.name) + '-' + i} className="flex flex-wrap justify-between gap-2 py-2">
              <span>{r.name}{r.declined ? ' · recusa registrada pelo responsável' : ''}</span>
              <span className="text-muted-foreground">{r.school_name} · {r.class_name}{r.guardian_whatsapp ? ' · ' + r.guardian_whatsapp : ''}</span>
            </li>
          ))}
        </ul>
        {pending.length > 200 && <p className="text-xs">Mostrando 200; baixe a lista completa.</p>}
        {!pending.length && <p className="text-sm text-emerald-700">Nenhuma pendência neste filtro.</p>}
      </Block>
    </div>
  );
}

function Wristbands({ state, run, busy, can }: any) {
  // Todos os hooks antes de qualquer retorno antecipado: declarar hook depois
  // do loading/erro muda a ordem entre renderizações e quebra o painel.
  const [selected, setSelected] = useState<number[]>([]),
    [q, setQ] = useState(''),
    [status, setStatus] = useState(''),
    [confirming, setConfirming] = useState('');
  useEffect(() => { setSelected([]); setConfirming(''); }, [q, status]);
  if (state.loading) return <Busy />;
  if (state.error) return <ErrorBox message={state.error} />;
  const d = state.data,
    rows = d.rows.filter(
      (r: any) =>
        (!q || r.student.name.toLowerCase().includes(q.toLowerCase())) &&
        (!status || r.status === status || r.message_status === status),
    ),
    toggle = (id: number) => setSelected(selected.includes(id) ? selected.filter((v) => v !== id) : [...selected, id]),
    selectedRows = d.rows.filter((r: any) => selected.includes(r.id)),
    dueHolders = selectedRows.reduce((n: number, r: any) => n + (r.payment_due_count ?? r.holders.filter((h: any) => h.payment_due).length), 0),
    unitPrice = Number(d.payment?.unit_price || 0),
    dueAmount = selectedRows.reduce((n: number, r: any) => n + Number(r.amount_due || 0), 0);
  return (
    <div className="space-y-5">
      {!d.config.wristband_pickup_location && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">
          <strong>Falta configurar o local de retirada.</strong> As mensagens ficam guardadas como
          pendentes de configuração e não são enviadas sem essa informação.
        </p>
      )}
      <Block title="Pulseiras gratuitas">
        <p className="text-sm text-muted-foreground">
          Cada aluno autorizado recebe um conjunto de três pulseiras. Os números abaixo contam alunos, não pulseiras individuais.
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {[[ "Liberadas",d.totals.released ],["Retiradas",d.totals.picked_up],["A retirar",d.totals.pending_pickup],["Prazo vencido",d.totals.payment_due],["Alunos com mensagem na fila",d.totals.queued]].map(([label,count]) => <div key={String(label)} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-lg font-semibold">{count}</p></div>)}
        </div>
        <p className="text-xs text-muted-foreground">{d.totals.queued_messages ?? d.totals.queued} mensagem(ns) de pulseira na fila no total — recolocar na fila cria outra mensagem, por isso pode ser mais que o número de alunos. {unitPrice ? `Pulseira dos pais após o prazo: ${money(unitPrice)} cada.` : 'Valor da pulseira dos pais após o prazo ainda não configurado.'}</p>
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
              Trazer autorizados novos
            </Button>
          </div>
        </div>
        {can('guests', true) && (
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy || !selected.length} onClick={async () => {
              if (confirming !== 'pickup') { setConfirming('pickup'); return; }
              if (await run('wristband_pickup', { ids: JSON.stringify(selected) })) { setSelected([]); setConfirming(''); }
            }}>
              {confirming === 'pickup' ? `Confirmar retirada de ${selected.length} aluno(s)?` : `Marcar retirada dos selecionados (${selected.length})`}
            </Button>
            <Button variant="outline" disabled={busy || !selected.length || !dueHolders} onClick={async () => {
              if (confirming !== 'paid') { setConfirming('paid'); return; }
              if (await run('wristband_paid', { ids: JSON.stringify(selected) })) { setSelected([]); setConfirming(''); }
            }}>
              {confirming === 'paid'
                ? unitPrice
                  ? `Confirmar pagamento de ${money(dueAmount)}? (${dueHolders} pulseira(s) × ${money(unitPrice)})`
                  : `Confirmar pagamento de ${dueHolders} pulseira(s)? Valor por pulseira não configurado`
                : dueHolders
                  ? `Registrar pagamento dos pais (${money(dueAmount)})`
                  : 'Registrar pagamento dos pais (sem valor devido nos selecionados)'}
            </Button>
            {!!selected.length && (
              <span className="self-center text-xs text-muted-foreground">
                {dueHolders
                  ? `${dueHolders} pulseira(s) dos pais com prazo vencido nos selecionados${unitPrice ? `, ${money(dueAmount)} no total` : ', valor por pulseira não configurado'}.`
                  : 'Nenhuma pulseira dos pais com pagamento devido nos selecionados.'}
              </span>
            )}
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
                    {r.student.school_name} · {r.student.class_name} · WhatsApp: {messageLabel(r.message_status)}
                    {r.pickup_deadline ? ' · prazo ' + new Date(r.pickup_deadline).toLocaleString('pt-BR') : ''}
                    {r.payment_due_count ? ` · prazo vencido: ${r.payment_due_count} pulseira(s) dos pais${unitPrice ? ', ' + money(r.amount_due) + ' devido' : ' (valor não configurado)'}` : ''}
                  </p>
                  <details className="sl-disclosure mt-3"><summary>Ver pulseiras ({r.holders.filter((h:any)=>h.picked_up_at).length}/{r.holders.length} retiradas)</summary>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {r.holders.map((h: any) => (
                      <div key={h.holder} className="rounded-lg bg-slate-50 p-3 text-sm">
                        <strong>{h.holder}</strong>
                        <p className="break-all text-xs">{h.code}</p>
                        <p className="text-xs">{h.picked_up_at ? 'Retirada' : h.paid_at ? 'Prazo vencido: pagamento registrado' : h.payment_due ? `Prazo vencido: pagamento devido${unitPrice ? ' (' + money(unitPrice) + ')' : ''}` : 'Liberada'}</p>
                        {can('guests', true) && !h.picked_up_at && (
                          <Button size="sm" variant="outline" disabled={busy} onClick={() => run('wristband_pickup', { ids: JSON.stringify([r.id]), holder: h.holder })}>
                            Marcar retirada
                          </Button>
                        )}
                      </div>
                    ))}
                  </div></details>
                </div>
                {can('guests', true) && (
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => run('wristband_whatsapp_resend', { student_id: r.student.id })}>
                    Recolocar mensagem na fila
                  </Button>
                )}
              </div>
            </article>
          ))}
          {!rows.length && <p className="text-sm text-muted-foreground">Nenhuma pulseira neste filtro. Limpe a busca/situação ou use “Trazer autorizados novos” se alguém autorizou e não apareceu.</p>}
        </div>
      </Block>
    </div>
  );
}

function Official({ state, catalog, cls, setCls, run, busy }: any) {
  const [names, setNames] = useState(''),
    [selected, setSelected] = useState<number[]>([]),
    [confirmRemove, setConfirmRemove] = useState<number | null>(null),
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
      <Block title="Lista oficial da turma">
        <details className="sl-disclosure" open={!rows.length}><summary>Importar nomes (opcional)</summary>
        <p className="text-sm text-muted-foreground">
          Cole um nome por linha ou envie CSV. A mesma lista gera os cartões de identificação com nome e série para a foto; depois marque quem já fez a foto oficial sem cartão. (Plaquinha com QR Code é outra coisa: fica em Pré-cadastro.)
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
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={busy || !cls || !names.trim()} onClick={async()=>{ if (await run('official_students_import',{class_id:cls,names})) setNames(''); }}>
            Importar sem duplicar
          </Button>
          {names.trim() && <span className="text-sm text-muted-foreground">{names.split('\n').filter((v:string)=>v.trim()).length} nome(s) lidos — confira antes de importar. Se der erro, o texto fica aqui.</span>}
        </div>
        </details>
      </Block>
      <Block title="Lista oficial e fotografados">
        <div className="flex flex-wrap gap-2">
          <Button disabled={busy || !selected.length} onClick={async()=>{ if (await run('official_photographed_batch',{ids:JSON.stringify(selected),photographed:'1'})) setSelected([]); }}>
            Marcar fotografados ({selected.length})
          </Button>
          <Button variant="outline" disabled={!rows.length} onClick={printPlaquinhas}>Imprimir cartões de identificação</Button>
          <Button variant="outline" disabled={!rows.length} onClick={()=>downloadCsv('plaquinhas.csv', state.data.plaquinhas)}>Baixar cartões (CSV)</Button>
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
              <Button size="sm" variant="ghost" disabled={busy} onClick={async()=>{ if (confirmRemove !== r.id) { setConfirmRemove(r.id); return; } if (await run('official_student_delete',{id:r.id})) setConfirmRemove(null); }}>{confirmRemove === r.id ? 'Confirmar remoção?' : 'Remover'}</Button>
            </li>
          ))}
        </ul>
        {!rows.length && <p className="text-sm text-muted-foreground">Nenhum nome na lista oficial deste filtro.</p>}
      </Block>
    </div>
  );
}

function Config({ state, queue, run, busy, communication }: any) {
  const [values, setValues] = useState<any>({});
  const config = { ...state.data?.config, ...values },
    savedConfig = state.data?.config || {},
    savedBaseUrl = savedConfig.effective_public_base_url || savedConfig.public_base_url || '';
  useUnsaved(Object.keys(values).length > 0);
  if (state.loading) return <Busy />;
  if (state.error) return <ErrorBox message={state.error} />;
  const field = (key:string,label:string,type='text') => (
    <div className="space-y-2" key={key}>
      <label className="text-sm font-medium" htmlFor={'cfg-'+key}>{label}</label>
      <Input id={'cfg-'+key} type={type} value={config[key] || ''} onChange={(e:any)=>setValues(v=>({...v,[key]:e.target.value}))} />
    </div>
  );
  return (
    <div className="space-y-5">
      {!communication && <Block title="Retirada das pulseiras e prazos públicos">
        <p className="text-sm text-muted-foreground">
          Sem local de retirada, a mensagem fica pendente de configuração. Com local preenchido,
          ela entra na fila de WhatsApp.{' '}
          {savedConfig.whatsapp_provider_configured
            ? 'O envio automático pela Meta está ativo: a fila envia sozinha pelos templates aprovados.'
            : 'O provedor oficial ainda não está configurado, então enfileirar não significa enviado.'}
        </p>
        <p className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
          <strong>Abertura e prazo governam os formulários de verdade</strong>, junto com o
          interruptor manual em Preferências da formatura: antes da abertura e depois do prazo o
          formulário fecha, mesmo com o interruptor ligado; interruptor desligado fecha sempre.
          Sem data preenchida, só o interruptor manda. Para abrir sozinho na data, deixe o
          interruptor ligado.
        </p>
        {!savedBaseUrl && (
          <p className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900" role="alert">
            <strong>Falta o endereço público do site.</strong> Sem ele, as mensagens com link
            (pré-cadastro e autorização) ficam pendentes de configuração e não entram na fila.
            Preencha em Comunicações da formatura, no campo “Endereço público do site”.
          </p>
        )}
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
        <Button disabled={busy || !Object.keys(values).length} onClick={async ()=>{if (await run('wristband_config_save', values)) setValues({});}}>Salvar prazos e locais</Button>
        <Button asChild variant="outline"><a href="#emails">Editar mensagens de WhatsApp</a></Button>
      </Block>}
      {communication && <>
      <Block title="Mensagens automáticas de WhatsApp">
        {queue.data?.integration ? (
          <div className="space-y-3">
            {queue.data.integration.configured ? (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900" role="status">
                <strong>Envio automático ativo</strong> pela WhatsApp Cloud API (Meta oficial).
                Número (ID {queue.data.integration.phone_number_id_masked || '—'})
                {queue.data.integration.waba_configured ? ` · conta ${queue.data.integration.waba_id_masked}` : ' · conta (WABA) não informada no servidor'}
                {' '}· Graph API {queue.data.integration.api_version}.
                {queue.data.daily && (
                  <> Limite atual: <strong>{queue.data.daily.daily_unique_limit} contatos únicos em 24h</strong> ({queue.data.daily.unique_sent_24h} já usados na janela, restam {queue.data.daily.remaining_today}).</>
                )}
                {queue.data.daily?.held_by_daily_limit > 0 && (
                  <span className="mt-1 block font-medium text-red-800" role="alert">
                    {queue.data.daily.held_by_daily_limit} mensagem(ns) represada(s) pelo limite diário: elas saem sozinhas quando a janela de 24h abrir. Não precisa reenviar.
                  </span>
                )}
                {!queue.data.integration.webhook_verify_token_configured && (
                  <span className="mt-1 block">Webhook sem token de verificação no servidor: status de entrega/leitura e pedidos de parada (PARAR) só chegam depois de configurar o webhook na Meta.</span>
                )}
                {queue.data.integration.webhook_verify_token_configured && !queue.data.integration.app_secret_configured && (
                  <span className="mt-1 block">Webhook sem segredo do aplicativo no servidor: configure WHATSAPP_APP_SECRET para conferir a assinatura dos avisos da Meta.</span>
                )}
              </div>
            ) : (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="status">
                <strong>API ainda não conectada.</strong> As mensagens ficam na fila, sem envio real.
                Para ativar, a equipe técnica configura no servidor: {queue.data.integration.missing.join(', ')}.
                Nenhuma credencial é digitada aqui no painel.
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={busy} onClick={() => run('whatsapp_test_connection', {})}>
                Testar conexão com a Meta (não envia mensagem)
              </Button>
              {queue.data.integration.configured && (
                <Button variant="outline" disabled={busy} onClick={() => run('whatsapp_process_now', {})}>
                  Enviar fila agora
                </Button>
              )}
            </div>
            <details className="sl-disclosure">
              <summary>Templates que precisam estar aprovados na Meta (pt_BR, utilidade)</summary>
              <div className="space-y-2 pt-3 text-sm">
                <p className="text-muted-foreground">
                  O texto que a família recebe é o do template aprovado na Meta, se apresentando
                  como <strong>Forma Se Ligue</strong>. Os modelos editáveis abaixo são a prévia
                  guardada na fila: editar aqui não muda o template na Meta.
                </p>
                <ul className="space-y-2">
                  {queue.data.integration.templates.map((t:any)=>(
                    <li key={t.key} className="rounded-lg border p-3">
                      <p><strong>{t.label}</strong> · <code>{t.name}</code>{t.button ? ` · botão “${t.button.text}”` : ''}</p>
                      <p className="text-muted-foreground">{t.body}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </details>
          </div>
        ) : (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="status">
            Conferindo o estado da integração…
          </div>
        )}
        <p className="text-sm text-muted-foreground">Edite os modelos de cada etapa. Abra apenas a mensagem que precisar alterar.</p>
        {!savedBaseUrl ? (
          <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900" role="alert">
            <strong>Falta o endereço público do site.</strong> Sem ele, os links das mensagens
            sairiam quebrados — por isso as mensagens com link ficam{' '}
            <strong>pendentes de configuração</strong> e não entram na fila até preencher o
            endereço abaixo (ex.: https://seusite.com.br) e salvar.
          </div>
        ) : (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
            Links das mensagens usam{' '}
            <strong className="break-all">
              {savedBaseUrl}
            </strong>
            {savedConfig.public_base_url
              ? ' (endereço desta temporada).'
              : ' (endereço do sistema — preencha o campo abaixo só se as mensagens usarem outro domínio).'}
          </p>
        )}
        {field('public_base_url','Endereço público do site (links das mensagens)','url')}
        <p className="text-xs text-muted-foreground">
          É o mesmo domínio do site. Se ficar vazio, vale o endereço HTTPS do sistema
          (Configurações do site); sem nenhum dos dois, mensagem com link fica pendente.
        </p>
        {[
          ['pre_registration_message_template','1. Pré-cadastro · número do aluno'],
          ['pre_registration_guardian_message_template','1. Pré-cadastro · número do responsável'],
          ['student_completed_message_template','2. Confirmação da inscrição do aluno'],
          ['guardian_authorization_message_template','3. Solicitação de autorização ao responsável'],
          ['authorization_confirmed_message_template','4. Confirmação da autorização'],
          ['wristband_message_template','5. Retirada das pulseiras'],
        ].map(([key,label])=>(
          <details key={key} className="sl-disclosure"><summary>{label}</summary>
            <div className="space-y-2 pt-3">
              <label className="sr-only" htmlFor={'cfg-'+key}>{label}</label>
              <Textarea id={'cfg-'+key} rows={5} value={config[key] || ''} onChange={(e:any)=>setValues(v=>({...v,[key]:e.target.value}))} />
              <p className="text-xs text-muted-foreground">Variáveis: {key === 'wristband_message_template' ? '{ALUNO} {RESPONSAVEL} {ESCOLA} {TURMA} {LOCAL} {HORARIO} {PRAZO} {ANO}' : '{ALUNO} {RESPONSAVEL} {ESCOLA} {TURMA} {CODIGO} {LINK} {ANO}'}</p>
            </div>
          </details>
        ))}
        <Button disabled={busy || !Object.keys(values).length} onClick={async ()=>{if (await run('wristband_config_save', values)) setValues({});}}>Salvar modelos</Button>
      </Block>
      <Block title="Fila de WhatsApp">
        {queue.loading ? <Busy /> : queue.error ? <ErrorBox message={queue.error} /> : (
          <>
            <p className="text-sm text-muted-foreground">{queue.data.note}</p>
            {queue.data.public_base_url_configured === false && (
              <p className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900" role="alert">
                <strong>Endereço público do site não configurado.</strong> Mensagens com link
                estão pendentes de configuração acima; preencha o endereço e salve para liberá-las
                para a fila.
              </p>
            )}
                        <p className="text-sm">
              Mostrando {Math.min(100, queue.data.rows.length)} de {queue.data.total ?? queue.data.rows.length} mensagem(ns), das mais antigas para as mais novas
              {queue.data.counts ? ` · ${queue.data.counts.queued || 0} na fila aguardando envio · ${(queue.data.counts.sent || 0) + (queue.data.counts.delivered || 0) + (queue.data.counts.read || 0)} aceita(s)/entregue(s)/lida(s) · ${queue.data.counts.failed || 0} com falha · ${queue.data.counts.opted_out || 0} não enviada(s) por pedido de parada · ${queue.data.counts.pending_configuration || 0} aguardando configuração · ${queue.data.counts.missing_phone || 0} sem telefone` : ''}.
            </p>
            {queue.data.daily?.held_by_daily_limit > 0 && (
              <p className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900" role="alert">
                <strong>Fila represada pelo limite diário:</strong> {queue.data.daily.held_by_daily_limit} mensagem(ns)
                esperando a janela de 24h abrir (limite de {queue.data.daily.daily_unique_limit} contatos únicos).
                Elas saem sozinhas, na ordem da fila.
              </p>
            )}
            <ul className="divide-y text-sm">
              {queue.data.rows.slice(0,100).map((r:any)=>(
                <li key={r.id} className="space-y-1 py-3">
                  <details className="sl-disclosure"><summary>{r.student_name || 'Aluno não identificado'} · {r.event_label || eventLabel(r.event)} · {messageLabel(r.status)}{r.hold_reason === 'daily_unique_limit' ? ' · represada pelo limite diário' : ''}{r.configuration_issue === 'public_base_url_missing' ? ' · falta o endereço público do site' : ''} · {queueDate(r.created_at)}</summary><p className="text-xs text-muted-foreground">Para: {r.recipient_name || r.variables?.responsavel || r.student_name || '—'} · {r.to || "Sem telefone"} · enfileirada em {queueDate(r.created_at)}{r.attempts ? ` · ${r.attempts} tentativa(s)` : ''}</p>{(r.error || r.last_error) && <p className="text-sm text-red-800">{r.error || r.last_error}</p>}<p className="whitespace-pre-wrap text-muted-foreground">{r.body}</p></details>
                </li>
              ))}
            </ul>
            {!queue.data.rows.length && <p className="text-sm">Nenhuma mensagem na fila.</p>}
          </>
        )}
      </Block>
      </>}
    </div>
  );
}

async function readQrCode(file: File): Promise<string> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(image.data, canvas.width, canvas.height)?.data || '';
  } catch {
    return '';
  }
}

function Plaquinhas({ state, catalog, cls, run, busy, refresh, notify, setError, canWrite }: any) {
  const [uploading, setUploading] = useState(false),
    [confirmDiscard, setConfirmDiscard] = useState<number | null>(null),
    [selected, setSelected] = useState<number[]>([]),
    [edits, setEdits] = useState<any>({}),
    [photos, setPhotos] = useState<any>({});
  if (state.loading) return <Busy />;
  if (state.error) return <ErrorBox message={state.error} />;
  const d = state.data,
    pending = d.rows.filter((r: any) => r.status === 'pending_review'),
    toggle = (id: number) =>
      setSelected(selected.includes(id) ? selected.filter((v) => v !== id) : [...selected, id]),
    value = (r: any, key: string) => edits[r.id]?.[key] ?? r[key] ?? '',
    setValue = (r: any, key: string, v: any) =>
      setEdits({ ...edits, [r.id]: { ...r, ...edits[r.id], [key]: v } });
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setError('');
    try {
      const list = [...files].slice(0, 60),
        codes = await Promise.all(list.map(readQrCode)),
        form = new FormData();
      list.forEach((f) => form.append('photos', f));
      form.append('codes', JSON.stringify(codes));
      if (cls) form.append('class_id', cls);
      const r = await request('plaquinha_upload', form);
      notify((files.length > 60 ? `Enviadas as primeiras 60 de ${files.length} fotos; envie as ${files.length - 60} restantes em outro lote. ` : '') + r.message);
      refresh((v: number) => v + 1);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setUploading(false);
    }
  }
  async function showPhoto(r: any) {
    if (photos[r.id]) return;
    try {
      const out = await request('plaquinha_photo', undefined, { id: r.id });
      setPhotos({ ...photos, [r.id]: out.data_url });
    } catch (e: any) {
      setError(e.message);
    }
  }
  return (
    <div className="space-y-5">
      <Block title="Subir fotos das plaquinhas">
        <p className="text-sm text-muted-foreground">
          Envie as fotos das plaquinhas em lote (até 60 por vez). O código do QR é lido
          automaticamente aqui no navegador; nome, escola, série e WhatsApp escritos à mão você
          confere e corrige abaixo, com a foto ao lado. <strong>Nada é gerado nem enviado sem o seu OK.</strong>{' '}
          Se escolher a turma do lote acima, ela já vem preenchida nas plaquinhas enviadas.
        </p>
        <div className="space-y-2">
          <label className="text-sm font-medium" htmlFor="plaquinha_files">
            Fotos das plaquinhas
          </label>
          <Input
            id="plaquinha_files"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            disabled={uploading || !canWrite}
            onChange={(e: any) => upload(e.target.files)}
          />
          {uploading && <p className="text-sm">Lendo os QR Codes e enviando…</p>}
          <p className="text-xs text-muted-foreground">Formatos aceitos: JPG, PNG ou WebP. Foto HEIC de iPhone não aparece no seletor — converta para JPG antes.</p>
          {!canWrite && <p className="rounded-lg bg-amber-50 p-3 text-sm">Seu acesso é só de consulta nesta tela. Para subir fotos e dar OK, fale com o administrador.</p>}
        </div>
        <p className="text-sm text-muted-foreground">
          {d.totals.pending_review} aguardando conferência · {d.totals.approved} plaquinha(s) aprovada(s) ·{' '}
          {d.totals.pre_registrations ?? (d.totals.awaiting_student + d.totals.completed + (d.totals.already_enrolled || 0))} pré-cadastro(s) no total
          ({d.totals.awaiting_student} aguardando o aluno completar · {d.totals.completed} concluído(s) · {d.totals.already_enrolled || 0} já inscrito(s)).
          {d.totals.approved > (d.totals.pre_registrations ?? Infinity) && ' Aprovadas passam dos pré-cadastros porque plaquinha repetida reaproveita o pré-cadastro existente, sem gerar outro.'}
        </p>
      </Block>
      <Block title="Conferência das plaquinhas">
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={busy || !canWrite || !selected.length}
            onClick={async () => {
              const batch = pending.filter((v: any) => selected.includes(v.id) && photos[v.id]);
              if (!batch.length || batch.length !== selected.length) {
                setError('Abra a foto de cada plaquinha selecionada antes de dar OK — é a conferência que evita WhatsApp trocado.');
                return;
              }
              for (const r of batch) {
                if (edits[r.id] && !(await run("plaquinha_save", { ...r, ...edits[r.id] }, `Plaquinha ${r.code || r.file_name}${value(r, 'name') ? ' (' + value(r, 'name') + ')' : ''}`))) return;
              }
              if (await run("plaquinha_approve", { ids: JSON.stringify(batch.map((r:any)=>r.id)) })) setSelected([]);
            }}
          >
            Dar OK nos selecionados ({selected.length})
          </Button>
          <span className="self-center text-xs text-muted-foreground">
            {pending.filter((r:any)=>photos[r.id]).length} de {pending.length} fotos abertas para conferência. O OK gera o pré-cadastro e enfileira a mensagem de WhatsApp
            {catalog?.whatsapp_provider_configured
              ? ' (envio automático pela Meta ativo: sai sozinha da fila).'
              : ' (provedor ainda não configurado: fica na fila, sem envio real).'}
          </span>
        </div>
        <div className="space-y-4">
          {pending.map((r: any) => (
            <article key={r.id} className="rounded-xl border p-4">
              <div className="flex flex-wrap items-start gap-4">
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5"
                  aria-label={'Selecionar plaquinha ' + (r.code || r.file_name)}
                  disabled={!canWrite || !photos[r.id]}
                  checked={selected.includes(r.id)}
                  onChange={() => toggle(r.id)}
                />
                <div className="w-56 shrink-0 space-y-2">
                  {photos[r.id] ? (
                    <img src={photos[r.id]} alt={'Foto da plaquinha ' + (r.code || '')} className="w-full rounded-lg border" />
                  ) : (
                    <Button variant="outline" onClick={() => showPhoto(r)}>
                      Abrir foto para conferir
                    </Button>
                  )}
                  <p className="break-all text-xs text-muted-foreground">
                    {r.file_name}
                    {r.code_source === 'qr'
                      ? ' · código lido do QR'
                      : r.code_source === 'filename'
                        ? ' · código pelo nome do arquivo'
                        : ' · código não lido, confira na foto'}
                  </p>
                </div>
                <div className="grid min-w-0 flex-1 basis-64 gap-3 sm:grid-cols-2">
                  <Field label="Código da plaquinha" name={'code-' + r.id} value={value(r, 'code')} onChange={(e: any) => setValue(r, 'code', e.target.value)} />
                  <Field label="Nome completo do aluno" name={'name-' + r.id} value={value(r, 'name')} onChange={(e: any) => setValue(r, 'name', e.target.value)} />
                  <SelectField
                    label="Escola"
                    name={'school-' + r.id}
                    value={String(value(r, 'school_id') || '')}
                    onChange={(e: any) => setValue(r, 'school_id', e.target.value)}
                  >
                    <option value="">Selecione</option>
                    {catalog.schools.map((s: any) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </SelectField>
                  <SelectField
                    label="Série / turma"
                    name={'class-' + r.id}
                    value={String(value(r, 'class_id') || '')}
                    onChange={(e: any) => {
                      const cl = catalog.classes.find((c: any) => String(c.id) === e.target.value);
                      setEdits({
                        ...edits,
                        [r.id]: {
                          ...r,
                          ...edits[r.id],
                          class_id: e.target.value,
                          class_name: cl?.name || '',
                          school_id: cl?.school_id || value(r, 'school_id'),
                        },
                      });
                    }}
                  >
                    <option value="">Selecione</option>
                    {catalog.classes
                      .filter((c: any) => !value(r, 'school_id') || String(c.school_id) === String(value(r, 'school_id')))
                      .map((c: any) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                  </SelectField>
                  <Field label="WhatsApp da plaquinha" name={'whatsapp-' + r.id} type="tel" inputMode="tel" value={value(r, 'whatsapp')} onChange={(e: any) => setValue(r, 'whatsapp', e.target.value)} />
                  <SelectField
                    label="De quem é esse número?"
                    name={'owner-' + r.id}
                    value={value(r, 'whatsapp_owner') || 'aluno'}
                    onChange={(e: any) => setValue(r, 'whatsapp_owner', e.target.value)}
                  >
                    <option value="aluno">Do aluno</option>
                    <option value="mae">Da mãe</option>
                    <option value="pai">Do pai</option>
                    <option value="responsavel">De outro responsável</option>
                  </SelectField>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" disabled={busy || !canWrite} onClick={() => run('plaquinha_save', { ...r, ...edits[r.id] })}>
                  Salvar sem dar OK
                </Button>
                <Button
                  size="sm"
                  disabled={busy || !canWrite || !photos[r.id]}
                  onClick={async () => {
                    if (!photos[r.id]) return;
                    if (edits[r.id] && !(await run('plaquinha_save', { ...r, ...edits[r.id] }, `Plaquinha ${r.code || r.file_name}${value(r, 'name') ? ' (' + value(r, 'name') + ')' : ''}`))) return;
                    await run('plaquinha_approve', { ids: JSON.stringify([r.id]) });
                  }}
                >
                  Conferido, dar OK
                </Button>
                <Button size="sm" variant="ghost" disabled={busy || !canWrite} onClick={async () => { if (confirmDiscard !== r.id) { setConfirmDiscard(r.id); return; } if (await run('plaquinha_discard', { id: r.id })) setConfirmDiscard(null); }}>
                  {confirmDiscard === r.id ? 'Confirmar descarte?' : 'Descartar'}
                </Button>
              </div>
            </article>
          ))}
          {!pending.length && (
            <p className="text-sm text-muted-foreground">Nenhuma plaquinha aguardando conferência.</p>
          )}
        </div>
      </Block>
      <Block title="Pré-cadastros gerados">
        <details className="sl-disclosure"><summary>Ver cadastros ({d.pre_registrations.length})</summary>
        <ul className="divide-y text-sm">
          {d.pre_registrations.map((r: any) => (
            <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2">
              <span>
                <strong>{r.name}</strong> · {r.code}
              </span>
              <span className="text-muted-foreground">
                {r.school_name} · {r.class_name} ·{' '}
                {r.status === 'awaiting_student'
                  ? 'aguardando aluno completar'
                  : r.status === 'completed'
                    ? 'cadastro concluído'
                    : 'já estava inscrito'}
              </span>
            </li>
          ))}
        </ul>
        {!d.pre_registrations.length && (
          <p className="text-sm text-muted-foreground">Nenhum pré-cadastro ainda.</p>
        )}
        </details>
      </Block>
    </div>
  );
}
