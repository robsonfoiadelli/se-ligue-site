import { AuthorizationLink } from './authorization-link';
import { PanelSelect } from '@/components/ui/panel-select';
import { usePanelState } from '@/lib/panel-state';
import { ListTools } from './list-tools';
import { confirmAction } from '@/components/confirmation';
import { ResultSummary } from './result-summary';
import React, { useState } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Block, Grid, QueryView, SchoolFilters, ActionForm, F } from './admin-kit';
import { useQuery, useDebounce, Pager, Modal, ErrorBox } from './shared';
import { StudentDetail } from './student-detail';
import { PhotoContract } from './photo-contract';
import { request, date, money, boot, season } from '@/lib/api';
export function Operations({ mode, catalog, can, notify }: any) {
  const [filters, setFilters] = usePanelState<any>(
      'operations:' + mode + ':filters:' + location.search,
      {
        q: new URLSearchParams(location.search).get('q') || '',
        school_id: '',
        class_id: '',
        kind: '',
        status: new URLSearchParams(location.search).get('link_status') || '',
        source: 'review',
      },
      false,
      new URLSearchParams(location.search).has('q') ||
        new URLSearchParams(location.search).has('link_status'),
    ),
    [page, setPage] = usePanelState('operations:' + mode + ':page:' + location.search, 1),
    [version, refresh] = useState(0),
    [detail, setDetail] = useState<any>(null),
    [student, setStudent] = useState<any>(null),
    [contract, setContract] = useState<any>(null),
    [deletion, setDelete] = useState<any>(null),
    [error, setError] = useState(''),
    [sort, setSort] = usePanelState<any>('operations:' + mode + ':sort', {
      key: '',
      direction: 'asc',
    }),
    [selected, setSelected] = useState<number[]>([]);
  const [pageSize, setPageSize] = usePanelState('operations:' + mode + ':size', 30, true);
  const q = useDebounce(filters.q);
  const action: any = {
    authorizations: 'list',
    pending: 'pending_list',
    duplicates: 'duplicates',
    activity: 'activity',
    reports: 'report',
    legacy: 'legacy_list',
    help: 'error_list',
  };
  const params =
    mode === 'authorizations'
      ? {
          kind: 'authorizations',
          link_status: filters.status,
          page_size: pageSize,
          q,
          school_id: filters.school_id,
          class_id: filters.class_id,
          page,
          sort: sort.key === 'guardian' ? 'name' : sort.key,
          direction: sort.direction,
        }
      : mode === 'legacy'
        ? {
            state: filters.source,
            source: filters.origin || '',
            page,
            sort: sort.key,
            direction: sort.direction,
          }
        : {
            ...filters,
            q,
            page,
            ...(['pending', 'activity', 'help'].includes(mode)
              ? { sort: sort.key, direction: sort.direction }
              : {}),
          };
  const state = useQuery(action[mode], params, false, version);
  const changed = () => refresh((v) => v + 1),
    filter = (f: any) => {
      setFilters(f);
      setPage(1);
      setSelected([]);
    };
  const cols: any = {
    authorizations: [
      ['student_name', 'Aluno'],
      ['guardian', 'Responsável'],
      [
        'link_status',
        'Conferência',
        (v: string) =>
          ({
            confirmed: 'Vínculo confirmado',
            review: 'Conferir vínculo',
            declined: 'Não autorizou',
          })[v] || 'Recebida',
      ],
      ['school_name', 'Escola'],
      ['class_name', 'Turma'],
      ['whatsapp', 'WhatsApp'],
      ['created_at', 'Recebida em', date],
    ],
    pending: [
      ['name', 'Aluno'],
      ['school_name', 'Escola'],
      ['class_name', 'Turma'],
      ['flags', 'Pendências', (v) => v?.map((k) => state.data?.kinds[k] || k).join(' · ')],
    ],
    duplicates: [
      ['name', 'Aluno'],
      ['school_name', 'Escola'],
      ['class_name', 'Turma'],
      ['whatsapp', 'WhatsApp'],
      ['duplicate_reason', 'Motivo'],
    ],
    activity: [
      ['created_at', 'Data', date],
      ['user_name', 'Usuário'],
      ['action', 'Ação'],
      ['object_type', 'Registro'],
      ['object_id', 'ID'],
    ],
    legacy: [
      ['source_table', 'Origem'],
      ['source_id', 'ID de origem'],
      ['state', 'Situação'],
      ['reason', 'Motivo'],
    ],
    help: [
      ['created_at', 'Data', date],
      ['request_id', 'Referência'],
      ['message', 'Mensagem'],
    ],
  };
  return (
    <div className="space-y-5">
      {mode === 'authorizations' && (
        <ResultSummary
          data={state.data}
          loading={state.loading || filters.q !== q}
          label="registros de autorização"
          active={!!(filters.q || filters.school_id || filters.class_id || filters.status)}
          onClear={() =>
            filter({
              ...filters,
              q: new URLSearchParams(location.search).get('q') || '',
              school_id: '',
              class_id: '',
              status: '',
            })
          }
        />
      )}
      <Block>
        <ListTools
          name={mode}
          filters={filters}
          onApply={(v: any) => filter({ ...filters, ...v })}
          pageSize={pageSize}
          onPageSize={
            mode === 'authorizations'
              ? (v: number) => {
                  setPageSize(v);
                  setPage(1);
                }
              : undefined
          }
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={changed}>
            Atualizar
          </Button>
          {mode === 'authorizations' && boot.user.role === 'admin' && (
            <Button
              variant="destructive"
              disabled={!selected.length}
              onClick={async () => {
                try {
                  setDelete({
                    ...(await request('bulk_delete_preview', {
                      kind: 'authorizations',
                      ids: JSON.stringify(selected),
                    })),
                    ids: selected,
                  });
                } catch (e: any) {
                  notify(e.message, true);
                }
              }}
            >
              Excluir selecionadas ({selected.length})
            </Button>
          )}
          {mode === 'duplicates' && boot.user.role === 'admin' && (
            <Button
              onClick={async () => {
                try {
                  const r = await request('duplicate_recalculate', {});
                  notify(r.message);
                  changed();
                } catch (e: any) {
                  notify(e.message, true);
                }
              }}
            >
              Sinalizar possíveis duplicidades
            </Button>
          )}
          {mode === 'help' && boot.user.role === 'admin' && (
            <Button
              variant="outline"
              onClick={async () => {
                if (
                  await confirmAction(
                    'Limpar apenas os logs técnicos? O histórico será preservado.',
                  )
                ) {
                  await request('error_clear', {});
                  changed();
                }
              }}
            >
              Limpar logs técnicos
            </Button>
          )}
          {['authorizations', 'reports'].includes(mode) &&
            ['csv', 'xlsx', 'print']
              .filter((f) => mode === 'reports' || f !== 'print')
              .map((format) => (
                <Button key={format} asChild variant="outline">
                  <a
                    target={format === 'print' ? '_blank' : undefined}
                    rel="noopener"
                    href={
                      'api.php?' +
                      new URLSearchParams({
                        action:
                          mode === 'reports'
                            ? 'report_export'
                            : format === 'xlsx'
                              ? 'xlsx'
                              : 'export',
                        kind: 'authorizations',
                        format,
                        season: String(season),
                        ...params,
                      } as any)
                    }
                  >
                    {format === 'print' ? 'Imprimir / PDF' : format.toUpperCase()}
                  </a>
                </Button>
              ))}
        </div>
        {['authorizations', 'pending', 'reports'].includes(mode) && (
          <SchoolFilters
            searchLabel={
              mode === 'authorizations'
                ? 'Buscar autorização por aluno, responsável ou WhatsApp'
                : 'Buscar aluno'
            }
            searchPlaceholder={
              mode === 'authorizations' ? 'Aluno, responsável ou WhatsApp…' : 'Buscar aluno…'
            }
            query={mode !== 'reports'}
            catalog={catalog}
            value={filters}
            onChange={filter}
          />
        )}{' '}
        {mode === 'authorizations' && (
          <>
            {state.data?.authorization_counts && (
              <p className="text-sm text-muted-foreground" role="status">
                {state.data.authorization_counts.confirmed} registros com vínculo confirmado ·{' '}
                {state.data.authorization_counts.students} alunos autorizados ·{' '}
                {state.data.authorization_counts.review} para conferir ·{' '}
                {state.data.authorization_counts.declined} recusas. Quantidades conforme os filtros.
              </p>
            )}
          </>
        )}
        {mode === 'pending' && (
          <PanelSelect
            aria-label="Tipo de pendência"
            value={filters.kind}
            onChange={(e) => filter({ ...filters, kind: e.target.value })}
          >
            <option value="">Todas as pendências</option>
            {Object.entries(state.data?.kinds || {}).map(([k, v]: any) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </PanelSelect>
        )}
        {mode === 'reports' && (
          <PanelSelect
            value={filters.status}
            onChange={(e) => filter({ ...filters, status: e.target.value })}
          >
            <option value="">Todas as situações</option>
            {['inscrito', 'confirmado', 'pendente', 'cancelado', 'ausente'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </PanelSelect>
        )}
        {mode === 'legacy' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <PanelSelect
              value={filters.source}
              onChange={(e) => filter({ ...filters, source: e.target.value })}
            >
              {[
                ['review', 'Precisam de revisão'],
                ['all', 'Todos'],
                ['migrated', 'Migrados'],
                ['duplicate', 'Histórico repetido'],
                ['archived', 'Sem contrato'],
              ].map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </PanelSelect>
            <PanelSelect
              value={filters.origin || ''}
              onChange={(e) => filter({ ...filters, origin: e.target.value })}
            >
              <option value="">Todas as origens</option>
              {['wp_df2026_formandos', 'wp_df2026_autorizacoes', 'wp_fotos_2026_controle'].map(
                (v) => (
                  <option key={v}>{v}</option>
                ),
              )}
            </PanelSelect>
          </div>
        )}
        <QueryView state={state} retry={changed}>
          {(d) => {
            const rows = Array.isArray(d) ? d : d.rows || [];
            const reportCols = [
              ['escola', 'Escola'],
              ['turma', 'Turma'],
              ['alunos', 'Alunos'],
              ['autorizacoes', 'Autorizações'],
              ['duplicados', 'Duplicados'],
              ['revisar', 'Revisar'],
              ['convidados_gratuitos', 'Gratuitos'],
              ['convidados_extras', 'Extras'],
              ['convites_gratuitos', 'Ingressos gratuitos'],
              ...(can('finance')
                ? [
                    ['valor_convites', 'Convites', money],
                    ['contratado', 'Contratado', money],
                    ['recebido', 'Recebido', money],
                    ['saldo', 'Saldo', money],
                  ]
                : []),
            ];
            return (
              <>
                {mode === 'pending' && (
                  <div className="flex flex-wrap gap-3 text-sm">
                    {Object.entries(d.counts || {}).map(([k, v]: any) => (
                      <span key={k} className="rounded-lg bg-slate-50 p-3">
                        {d.kinds[k]}: <strong>{v}</strong>
                      </span>
                    ))}
                  </div>
                )}
                <Grid
                  defaultHiddenLabels={mode === 'authorizations' ? ['Conferência'] : undefined}
                  rows={rows}
                  onOpen={
                    mode === 'reports'
                      ? undefined
                      : async (r) => {
                          if (['pending', 'duplicates'].includes(mode)) setStudent(r.id);
                          else if (mode === 'legacy') {
                            try {
                              setDetail(await request('legacy_detail', undefined, { id: r.id }));
                            } catch (e: any) {
                              notify(e.message, true);
                            }
                          } else setDetail(r);
                        }
                  }
                  selectable={mode === 'authorizations' && boot.user.role === 'admin'}
                  selected={selected}
                  onSelect={setSelected}
                  sort={
                    ['authorizations', 'pending', 'activity', 'legacy', 'help'].includes(mode)
                      ? sort
                      : undefined
                  }
                  onSort={
                    ['authorizations', 'pending', 'activity', 'legacy', 'help'].includes(mode)
                      ? (s) => {
                          setSort(s);
                          setPage(1);
                          setSelected([]);
                        }
                      : undefined
                  }
                  columns={mode === 'reports' ? reportCols : cols[mode]}
                  actions={
                    mode === 'reports'
                      ? undefined
                      : (r) => (
                          <>
                            {['pending', 'duplicates'].includes(mode) ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setStudent(r.id)}
                                >
                                  Ver aluno
                                </Button>
                                {r.contract_id && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={async () => {
                                      try {
                                        setContract(
                                          await request('pending_contract', undefined, {
                                            id: r.contract_id,
                                          }),
                                        );
                                      } catch (e: any) {
                                        notify(e.message, true);
                                      }
                                    }}
                                  >
                                    Abrir fotos
                                  </Button>
                                )}
                              </>
                            ) : null}
                            {mode === 'authorizations' && boot.user.role === 'admin' && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={async () => {
                                  try {
                                    setDelete({
                                      ...(await request('bulk_delete_preview', {
                                        kind: 'authorizations',
                                        ids: JSON.stringify([Number(r.id)]),
                                      })),
                                      ids: [Number(r.id)],
                                    });
                                  } catch (e: any) {
                                    notify(e.message, true);
                                  }
                                }}
                              >
                                Excluir
                              </Button>
                            )}
                          </>
                        )
                  }
                />
                {d.pages && (
                  <Pager
                    page={d.page}
                    pages={d.pages}
                    total={d.total}
                    onPage={(p) => {
                      setPage(p);
                      setSelected([]);
                    }}
                  />
                )}
              </>
            );
          }}
        </QueryView>
        {error && <ErrorBox message={error} />}
      </Block>
      {student && (
        <StudentDetail
          id={student}
          can={can}
          notify={notify}
          onClose={() => setStudent(null)}
          onChanged={changed}
        />
      )}{' '}
      {contract && (
        <PhotoContract
          row={contract}
          can={can}
          onClose={() => setContract(null)}
          onSaved={changed}
        />
      )}
      {detail && (
        <Modal
          title={
            mode === 'authorizations'
              ? 'Autorização · ' + detail.student_name
              : 'Detalhes do registro'
          }
          open
          onClose={() => setDetail(null)}
        >
          {mode === 'authorizations' ? (
            <div className="space-y-3 text-sm">
              {[
                ['Aluno no original', detail.original_student_name || detail.student_name],
                ['Conferência', detail.review_reason || 'Vínculo confirmado'],
                ['Responsável', detail.guardian],
                ['CPF', detail.cpf],
                ['WhatsApp', detail.whatsapp || detail.whatsapp_original || 'Não informado'],
                ['E-mail', detail.email || detail.email_original || 'Não informado'],
                ['Tipo de registro', detail.evidence_label || 'Autorização com assinatura'],
                ['Assinatura', detail.signature || 'Não armazenada no sistema de origem'],
                ['Recebida em', date(detail.created_at)],
                ['Observações', detail.notes],
              ].map(([k, v]) => (
                <p key={k}>
                  <strong>{k}:</strong> {v}
                </p>
              ))}
              {detail.evidence_type === 'wordpress_historical' && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                  Aceite de participação registrado no WordPress. O sistema antigo não armazenava
                  assinatura neste cadastro.
                </p>
              )}
              <p>
                Uso de imagem:{' '}
                {detail.image_consent == null
                  ? 'Não informado no registro original'
                  : Number(detail.image_consent)
                    ? 'Autorizado'
                    : 'Não autorizado'}
              </p>
              <p className="whitespace-pre-wrap">{detail.terms}</p>
              {detail.link_status === 'review' &&
                detail.accepted &&
                can('students') &&
                can('authorizations', true) && (
                  <AuthorizationLink
                    row={detail}
                    onSaved={() => {
                      setDetail(null);
                      changed();
                      notify('Vínculo confirmado.');
                    }}
                  />
                )}
              {detail.validation_issues?.map((v: string) => (
                <p key={v} className="text-amber-800">
                  {v}
                </p>
              ))}
            </div>
          ) : (
            <Readable
              value={
                detail.raw_json
                  ? safeJson(detail.raw_json)
                  : detail.details
                    ? safeJson(detail.details)
                    : detail
              }
            />
          )}
        </Modal>
      )}
      {deletion && (
        <ActionForm
          title="Excluir autorização"
          description="Excluir a autorização bloqueia os convites gratuitos correspondentes até um novo aceite válido."
          action="bulk_delete"
          extra={{
            kind: 'authorizations',
            ids: JSON.stringify(deletion.ids),
            digest: deletion.digest,
          }}
          fields={[F('confirmation', 'Digite EXCLUIR')]}
          transform={(f) => {
            if (f.get('confirmation') !== 'EXCLUIR') throw Error('Digite EXCLUIR.');
            if (!deletion.eligible) throw Error('Registro protegido por vínculos.');
          }}
          onClose={() => setDelete(null)}
          onSaved={() => {
            setSelected([]);
            changed();
          }}
          submitLabel="Excluir autorização"
        >
          <p>
            {deletion.eligible} registro(s) liberados · {deletion.blocked} protegidos.
          </p>
        </ActionForm>
      )}
    </div>
  );
}
export function Readable({ value }: any) {
  if (value === null || value === undefined) return <span>—</span>;
  if (typeof value !== 'object')
    return <span className="whitespace-pre-wrap break-words">{String(value)}</span>;
  return (
    <dl className="space-y-3 text-sm">
      {Object.entries(value)
        .filter(([k]) => !['password', 'token', 'session_version'].includes(k))
        .map(([k, v]) => (
          <div key={k} className="rounded-lg border p-3">
            <dt className="font-medium">{k.replaceAll('_', ' ')}</dt>
            <dd className="mt-1 text-muted-foreground">
              <Readable value={v} />
            </dd>
          </div>
        ))}
    </dl>
  );
}

function safeJson(value: any) {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}
