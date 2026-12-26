import { PanelSelect } from '@/components/ui/panel-select';
import React, { useEffect, useRef, useState } from 'react';
import QR from 'qrcode';
import jsQR from 'jsqr';
import { Block, Grid, F, Fields, QueryView } from './admin-kit';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { useQuery, ErrorBox } from './shared';
import { request, date, season } from '@/lib/api';
export function reference(value: string) {
  const raw = value.trim();
  if (/^FM(?:7|F)-[0-9a-z]{1,12}-[a-f0-9]{32}$/.test(raw)) return { code: raw };
  if (/^FG11-[0-9a-z]{1,12}-[a-f0-9]{64}$/.test(raw)) return { gratuitos: raw };
  if (/^[a-f0-9]{64}$/.test(raw)) return { pedido: raw };
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw Error('Código ou link de ingresso inválido.');
  }
  if (!['http:', 'https:'].includes(u.protocol)) throw Error('Link inválido.');
  if (u.searchParams.get('season') && u.searchParams.get('season') !== String(season))
    throw Error('Selecione a temporada deste ingresso.');
  const h = new URLSearchParams(u.hash.slice(1));
  return reference(h.get('codigo') || h.get('gratuitos') || h.get('pedido') || '');
}
export const admissionURL = (code: string) =>
  new URL('ingressos?season=' + season + '#codigo=' + encodeURIComponent(code), location.href)
    .href;
export function Qr({ value }: any) {
  const q = QR.create(value, { errorCorrectionLevel: 'M' }),
    n = q.modules.size;
  let d = '';
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) if (q.modules.get(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  return (
    <svg
      className="mx-auto h-56 w-56 max-w-full"
      viewBox={`0 0 ${n + 8} ${n + 8}`}
      role="img"
      aria-label="QR Code do ingresso"
    >
      <rect width={n + 8} height={n + 8} fill="white" />
      <path d={d} fill="black" />
    </svg>
  );
}
export function Admissions({ data }: any) {
  const tickets = data.tickets || [data],
    event = data.event || {
      title: data.event_title,
      starts_at: data.starts_at,
      venue: data.venue,
      address: data.address,
    };
  return (
    <div className="admission-print-area space-y-5">
      <Button className="no-print" onClick={() => window.print()}>
        Imprimir / salvar PDF
      </Button>
      {tickets.map((t, i) => (
        <article
          key={t.code}
          className="admission-ticket break-inside-avoid space-y-3 rounded-xl border bg-white p-5 text-center text-slate-900"
        >
          <p className="text-xs font-semibold uppercase tracking-wide">
            {t.ticket_label || 'Convite extra pago'}
          </p>
          <h2 className="text-xl font-bold">{event.title}</h2>
          <p className="text-sm">
            {date(event.starts_at)} · {event.venue}
            <br />
            {event.address}
          </p>
          <Qr value={admissionURL(t.code)} />
          <p className="font-semibold">
            {data.student_name} · {data.school_name} {data.class_name}
          </p>
          <p className="text-xs">
            {t.ticket_kind === 'student'
              ? 'Uso exclusivo do aluno; apresente identificação.'
              : 'Uma entrada para convidado.'}
          </p>
          <p className="text-sm">
            {t.valid === false
              ? 'Ingresso bloqueado ou pagamento não confirmado.'
              : t.used || t.checked_at
                ? 'Entrada já registrada: ' + date(t.checked_at)
                : 'Uma entrada disponível, sujeita à conferência.'}
          </p>
          <code className="block break-all text-xs">{t.code}</code>
          <div className="no-print flex flex-wrap justify-center gap-2">
            <Button asChild size="sm" variant="outline">
              <a href={admissionURL(t.code)} target="_blank" rel="noopener">
                Abrir este ingresso
              </a>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                const url = await QR.toDataURL(admissionURL(t.code), { width: 1000, margin: 4 });
                const a = document.createElement('a');
                a.href = url;
                a.download = 'ingresso-' + t.code + '.png';
                a.click();
              }}
            >
              Salvar QR em PNG
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Cópias compartilham a mesma entrada. Cada código só pode ser utilizado uma vez.
          </p>
        </article>
      ))}
    </div>
  );
}
export function Checkin() {
  const [event, setEvent] = useState(''),
    [version, refresh] = useState(0),
    [value, setValue] = useState(''),
    [ticket, setTicket] = useState<any>(null),
    [verified, setVerified] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [camera, setCamera] = useState(false),
    [result, setResult] = useState('');
  const state = useQuery('checkin_summary', { event_id: event }, false, version),
    video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    scan = useRef(0),
    generation = useRef(0);
  const stop = () => {
    generation.current++;
    cancelAnimationFrame(scan.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setCamera(false);
  };
  useEffect(() => {
    const f = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', f);
    return () => {
      generation.current++;
      cancelAnimationFrame(scan.current);
      stream.current?.getTracks().forEach((t) => t.stop());
      document.removeEventListener('visibilitychange', f);
    };
  }, []);
  async function lookup(raw: string) {
    if (!event) {
      setError('Selecione a cerimônia.');
      return;
    }
    setBusy(true);
    setError('');
    setTicket(null);
    setResult('');
    setVerified(false);
    try {
      const ref = reference(raw);
      if (!ref.code) throw Error('Use o QR Code individual, não o acompanhamento do pedido.');
      const t = await request('admission_verify', { code: ref.code });
      setTicket(t);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function start() {
    setError('');
    if (!event) {
      setError('Selecione a cerimônia.');
      return;
    }
    stop();
    const g = generation.current;
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' } },
      });
      if (g !== generation.current || document.hidden) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = s;
      setCamera(true);
      requestAnimationFrame(async () => {
        try {
          if (!video.current) {
            stop();
            return;
          }
          video.current.srcObject = s;
          await video.current.play();
          const canvas = document.createElement('canvas'),
            ctx = canvas.getContext('2d', { willReadFrequently: true })!;
          let last = 0;
          const frame = (now: number) => {
            if (!stream.current || g !== generation.current) return;
            const v = video.current!;
            if (v.readyState >= 2 && now - last > 300) {
              last = now;
              canvas.width = Math.min(720, v.videoWidth);
              canvas.height = Math.round((v.videoHeight * canvas.width) / v.videoWidth);
              ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
              const image = ctx.getImageData(0, 0, canvas.width, canvas.height),
                qr = jsQR(image.data, canvas.width, canvas.height, {
                  inversionAttempts: 'dontInvert',
                });
              if (qr) {
                stop();
                setValue(qr.data);
                lookup(qr.data);
                return;
              }
            }
            scan.current = requestAnimationFrame(frame);
          };
          scan.current = requestAnimationFrame(frame);
        } catch {
          stop();
          setError('Não foi possível ler a câmera. Cole o código do ingresso.');
        }
      });
    } catch (e: any) {
      stop();
      setError('Não foi possível abrir a câmera. Use HTTPS, autorize a câmera ou cole o código.');
    }
  }
  const valid = ticket && ticket.valid && !ticket.used && String(ticket.event_id) === event;
  return (
    <div className="space-y-5">
      <Block title="Conferência de ingressos">
        <PanelSelect
          aria-label="Cerimônia do check-in"
          value={event}
          onChange={(e) => {
            stop();
            setEvent(e.target.value);
            setTicket(null);
          }}
        >
          <option value="">Selecione a cerimônia</option>
          {state.data?.events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title} · {date(e.starts_at)}
            </option>
          ))}
        </PanelSelect>
        <div className="flex gap-2">
          <Button onClick={start} disabled={busy}>
            Ler pela câmera
          </Button>
          {camera && (
            <Button variant="outline" onClick={stop}>
              Desligar câmera
            </Button>
          )}
        </div>
        <video
          ref={video}
          hidden={!camera}
          playsInline
          muted
          className="max-h-80 w-full rounded-xl"
        />
        <form
          className="flex flex-wrap gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            lookup(value);
          }}
        >
          <Input
            name="code"
            aria-label="Código do ingresso"
            required
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Cole o código ou link individual"
          />
          <Button disabled={busy}>Conferir ingresso</Button>
        </form>
        <p className="text-xs text-muted-foreground">
          A leitura sozinha não registra presença. Confira os dados e confirme a entrada.
        </p>
        {error && <ErrorBox message={error} />}
      </Block>
      {ticket && (
        <Block title={ticket.student_name}>
          <p>
            {ticket.ticket_label} · {ticket.event_title}
          </p>
          <p role="status">
            {result ||
              (String(ticket.event_id) !== event
                ? 'Este ingresso pertence a outra cerimônia.'
                : !ticket.valid
                  ? 'Ingresso bloqueado ou pagamento não confirmado.'
                  : ticket.used
                    ? 'Entrada já registrada: ' + date(ticket.checked_at)
                    : 'Ingresso válido e ainda não utilizado.')}
          </p>
          {valid && !result && (
            <>
              <label className="flex gap-2">
                {ticket.ticket_kind === 'student' && (
                  <>
                    <input
                      type="checkbox"
                      checked={verified}
                      onChange={(e) => setVerified(e.target.checked)}
                    />
                    Conferi a identificação do aluno.
                  </>
                )}
              </label>
              <Button
                disabled={busy || (ticket.ticket_kind === 'student' && !verified)}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const r = await request('admission_checkin', {
                      code: ticket.code,
                      event_id: event,
                      student_verified: verified ? '1' : '0',
                    });
                    setResult(r.message);
                    setTicket({ ...ticket, used: true });
                    refresh((v) => v + 1);
                  } catch (e: any) {
                    setError(e.message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Confirmar entrada
              </Button>
            </>
          )}
          <Button
            variant="outline"
            onClick={() => {
              setTicket(null);
              setValue('');
              setResult('');
            }}
          >
            Próximo ingresso
          </Button>
        </Block>
      )}
      <Block title="Resumo da recepção">
        <QueryView state={state}>
          {(d) => (
            <>
              <p>
                {d.checked} entradas · {d.issued} extras emitidos · {d.free_issued} gratuitos
                emitidos
              </p>
              <Grid
                rows={d.recent}
                columns={[
                  ['checked_at', 'Entrada', date],
                  ['title', 'Cerimônia'],
                  ['checker_name', 'Recepção'],
                ]}
              />
            </>
          )}
        </QueryView>
        <Button variant="outline" onClick={() => refresh((v) => v + 1)}>
          Atualizar
        </Button>
      </Block>
    </div>
  );
}
