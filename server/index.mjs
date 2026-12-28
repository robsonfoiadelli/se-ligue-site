import { preparePackage } from "./package-import.mjs";
import { readBuckets } from "./read-scopes.mjs";
import { statSync, readFileSync } from "node:fs";
import express from "express";
import multer from "multer";
import { resolve, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { createStore } from "./store.mjs";
import { dispatch, handlers, add } from "./api.mjs";
import "./uploads.mjs";
import "./exports.mjs";
import "./backups.mjs";
import "./legal.mjs";
import "./study.mjs";
import "./tickets.mjs";
import "./graduation-ops.mjs";
import "./pre-registration.mjs";
import "./communications.mjs";
import "./content.mjs";
import "./operations.mjs";
import "./migration-api.mjs";
import studySeed from "../frontend/src/study-seed.json" with { type: "json" };
import packageJson from "../package.json" with { type: "json" };
import { queueEvent } from "./communications.mjs";
import { runMail } from "./mail-worker.mjs";
import { checkSource } from "./source-monitor.mjs";
import { migrationPreview } from "./migration-api.mjs";
import { locationHandlers, verifyCity } from "./locations.mjs";
import {
  can,
  requireUser,
  fail,
  token,
  digest,
  passwordHash,
  passwordVerify,
  publicUser,
  yearNow,
  seasonOf,
  escapeHtml,
  HttpError,
  now,
} from "./security.mjs";
import { catalog } from "./domain.mjs";
import {
  whatsappConfig,
  processWhatsappQueue,
  testWhatsappConnection,
  verifyWhatsappWebhook,
  verifyWhatsappSignature,
  applyWhatsappWebhook,
} from "./whatsapp-cloud.mjs";
import {
  defaults,
  homeData,
  pageData,
  pageTitles,
  fejefConfig,
  fejefPolicy,
  universityDefault,
} from "./content.mjs";
locationHandlers(add);
await import("./extra-actions.mjs");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const privateRoutes = {
  dashboard: "overview",
  alunos: "students",
  convidados: "guests",
  autorizacoes: "authorizations",
  escolas: "schools",
  fotos: "contracts",
  financeiro: "finance",
  atendimento: "attendance",
  pacotes: "packages",
  "calendario-formaturas": "graduation-calendar",
  "fejef-admin": "fejef",
  "universitarios-admin": "university",
  contatos: "contacts",
  home: "home-editor",
  paginas: "pages",
  "configuracoes-site": "site-settings",
  configuracoes: "pages",
  backups: "backups",
  temporadas: "seasons",
  emails: "emails",
  equipe: "team",
  "meu-perfil": "profile",
  "privacidade-admin": "legal-editor",
};
export async function createApp(options = {}) {
  const publicUrl = new URL(
      options.publicUrl || process.env.PUBLIC_URL || "http://localhost:3000",
    ),
    basePath = publicUrl.pathname.replace(/\/$/, ""),
    dataDir = resolve(
      options.dataDir || process.env.DATA_DIR || resolve(root, "data"),
    ),
    store = options.store || (await createStore({ path: dataDir })),
    production = options.production ?? process.env.NODE_ENV === "production",
    // WhatsApp Cloud API: credenciais só do ambiente do servidor. Testes
    // injetam config/fetch mockados por options.whatsapp — nunca a Graph
    // API de verdade.
    waConfig = options.whatsapp?.config || whatsappConfig(),
    waFetch = options.whatsapp?.fetchImpl;
  if (production && publicUrl.protocol !== "https:")
    throw Error("PUBLIC_URL precisa usar HTTPS em produção.");
  if (basePath && !/^\/[a-zA-Z0-9/_-]+$/.test(basePath))
    throw Error("Caminho público inválido.");
  await mkdir(dataDir, { recursive: true, mode: 0o700 });
  const app = express(),
    router = express.Router(),
    cookieName = "sl_node_" + digest(basePath || "/").slice(0, 8);
  app.disable("x-powered-by");
  if (process.env.TRUST_PROXY === "1" || options.trustProxy)
    app.set("trust proxy", 1);
  app.get("/health", (req, res) =>
    res.json({ ok: true, app: "Se Ligue", version: packageJson.version }),
  );
  router.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
      "X-Frame-Options": "SAMEORIGIN",
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:; worker-src 'self'; media-src 'self' blob:; frame-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
    });
    next();
  });
  router.use(
    "/assets",
    express.static(resolve(root, "public/assets"), {
      dotfiles: "deny",
      maxAge: "1h",
      fallthrough: false,
    }),
  );
  router.use(
    "/media",
    express.static(resolve(dataDir, "media"), {
      dotfiles: "deny",
      index: false,
      fallthrough: false,
    }),
  );
  router.get("/manifest.webmanifest", (req, res) =>
    res.type("application/manifest+json").send({
      name: "Grupo Se Ligue",
      short_name: "Se Ligue",
      start_url: (basePath || "") + "/",
      scope: (basePath || "") + "/",
      display: "standalone",
      background_color: "#f8fafc",
      theme_color: "#0065bf",
      icons: [
        {
          src: "assets/home/logo-2027.png",
          sizes: "any",
          type: "image/png",
          purpose: "any",
        },
      ],
    }),
  );
  // Webhook da WhatsApp Cloud API: fora da sessão/CSRF (quem chama é a
  // Meta). GET valida o hub.verify_token; POST confere a assinatura
  // X-Hub-Signature-256 quando WHATSAPP_APP_SECRET está configurado e usa o
  // corpo cru para isso. Resposta e log sem nenhum dado pessoal.
  router.get("/webhooks/whatsapp", (req, res) => {
    const challenge = verifyWhatsappWebhook(req.query, waConfig);
    if (challenge === null)
      return res.status(403).type("text/plain").send("Forbidden");
    return res.status(200).type("text/plain").send(challenge);
  });
  router.post(
    "/webhooks/whatsapp",
    express.raw({ type: "*/*", limit: "1mb" }),
    async (req, res) => {
      const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (
        !verifyWhatsappSignature(
          raw,
          req.get("X-Hub-Signature-256"),
          waConfig,
        )
      )
        return res.status(401).json({ ok: false });
      let payload = null;
      try {
        payload = JSON.parse(raw.toString("utf8") || "{}");
      } catch {
        return res.status(400).json({ ok: false });
      }
      try {
        await store.transaction((s) => applyWhatsappWebhook(s, payload));
      } catch {
        // A Meta reenvia em caso de erro; não vazar detalhe nem dado pessoal.
        return res.status(500).json({ ok: false });
      }
      return res.status(200).json({ ok: true });
    },
  );
  router.use(
    express.urlencoded({ extended: false, limit: "2mb", parameterLimit: 1000 }),
  );
  router.use(express.json({ limit: "2mb" }));
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 50 * 1024 * 1024,
      files: 61,
      fields: 30,
      fieldSize: 2000000,
    },
  });
  const packageUpload = multer({
    storage: multer.diskStorage({
      destination(req, file, cb) {
        const dir = resolve(dataDir, "imports");
        mkdir(dir, { recursive: true, mode: 0o700 }).then(
          () => cb(null, dir),
          cb,
        );
      },
      filename(req, file, cb) {
        cb(null, token() + ".zip");
      },
    }),
    limits: { fileSize: 200 * 1024 * 1024, files: 1, fields: 5 },
  });
  router.use(async (req, res, next) => {
    try {
      const raw = String(req.headers.cookie || "")
        .split(";")
        .map((v) => v.trim())
        .find((v) => v.startsWith(cookieName + "="))
        ?.slice(cookieName.length + 1);
      let session =
        raw && /^[a-f0-9]{64}$/.test(raw)
          ? await store.read((s) => s.get("sessions", digest(raw)), {
              buckets: ["sessions"],
            })
          : null;
      if (!session || session.expires < Date.now()) {
        const raw = token();
        session = {
          id: digest(raw),
          csrf: token(),
          user_id: null,
          created_at: now(),
          expires: Date.now() + 8 * 3600000,
          season: yearNow(),
          agent: String(req.headers["user-agent"] || "").slice(0, 250),
        };
        await store.transaction((s) => s.put("sessions", session.id, session));
        res.cookie(cookieName, raw, {
          httpOnly: true,
          sameSite: "lax",
          secure: production || publicUrl.protocol === "https:",
          path: basePath || "/",
          maxAge: 8 * 3600000,
        });
      }
      const user = session.user_id
        ? await store.read((s) => s.get("users", session.user_id), {
            buckets: ["users"],
          })
        : null;
      req.ctx = {
        user: user?.active ? user : null,
        sessionId: session.id,
        csrf: session.csrf,
        season: seasonOf(
          req.query.season || req.body?.season || session.season || yearNow(),
        ),
        write: req.method === "POST",
        publicUrl: publicUrl.href.replace(/\/$/, ""),
        basePath,
      };
      res.set("Cache-Control", "no-store, private");
      if (req.method === "POST") {
        const origin = req.get("Origin");
        if (origin && origin !== publicUrl.origin)
          fail("Origem da solicitação inválida.", 403);
        const sent = req.get("X-CSRF-Token") || req.body?.csrf;
        if (!sent || sent !== session.csrf)
          fail("Sua sessão mudou. Atualize a página e tente novamente.", 403);
      }
      next();
    } catch (e) {
      next(e);
    }
  });
  const limiter = new Map();
  function rate(req, key, max = 60) {
    const k = key + ":" + req.ip,
      v = limiter.get(k) || { n: 0, until: Date.now() + 60000 };
    if (v.until < Date.now()) {
      v.n = 0;
      v.until = Date.now() + 60000;
    }
    if (++v.n > max) fail("Muitas tentativas. Aguarde um minuto.", 429);
    limiter.set(k, v);
    if (limiter.size > 10000)
      for (const [key, v] of limiter)
        if (v.until < Date.now()) limiter.delete(key);
  }
  const assetCache = new Map();
  function render(payload, entry = "public") {
    const files = [
      resolve(root, "public/assets/react/style.css"),
      resolve(root, "public/assets/react", entry + ".js"),
    ];
    let assetVersion = "development";
    try {
      const stamp = files
        .map((file) => {
          const st = statSync(file);
          return st.mtimeMs + ":" + st.size;
        })
        .join("|");
      let cached = assetCache.get(entry);
      if (!cached || cached.stamp !== stamp) {
        cached = {
          stamp,
          version: digest(
            files.map((file) => readFileSync(file, "utf8")).join("\n"),
          ).slice(0, 12),
        };
        assetCache.set(entry, cached);
      }
      assetVersion = cached.version;
    } catch {}

    const json = JSON.stringify(payload)
      .replaceAll("<", "\\u003c")
      .replaceAll(">", "\\u003e")
      .replaceAll("&", "\\u0026");
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${escapeHtml(payload.intro || payload.home?.institutional_intro || "Grupo Se Ligue")}" >${entry === "panel" ? '<meta name="robots" content="noindex,nofollow">' : ""}<title>${escapeHtml(payload.title || "Grupo Se Ligue")}</title><link rel="icon" href="assets/home/favicon.png"><link rel="manifest" href="manifest.webmanifest"><meta name="theme-color" content="#0065bf"><link rel="stylesheet" href="assets/fonts.css"><link rel="stylesheet" href="assets/react/style.css?v=${assetVersion}"><link rel="stylesheet" href="assets/${entry === "university" ? "university-game.css" : "public-site.css"}?v=${assetVersion}"></head><body><script id="react-bootstrap" type="application/json">${json}</script><div id="react-root"><p>Carregando Se Ligue…</p></div><script type="module" src="assets/react/${entry}.js?v=${assetVersion}"></script></body></html>`;
  }
  async function page(req, res, page, auth = {}, preview = false) {
    const ctx = req.ctx;
    const data = await store.read((s) => {
      const home = homeData(s, preview),
        base = {
          page,
          season: ctx.season,
          csrf: ctx.csrf,
          user: publicUser(ctx.user),
          brand: home.brand,
          logo: home.logo,
          home,
          publicLayout:
            page === "index"
              ? home.public_layout ||
                s.setting("layout_index", { blocks: {}, extra: [] })
              : s.setting("layout_" + page, { blocks: {}, extra: [] }),
          title: pageTitles[page] || home.brand,
          intro: "",
          guardianReady: true,
          fejef: { config: fejefConfig(s), policy: fejefPolicy(s) },
          auth: { error: "", notice: "", ...auth },
        };
      if (pageTitles[page]) {
        Object.assign(base, pageData(s, ctx, page));
        base.confirmation = base.popup;
      }
      if (page === "index") base.title = home.brand;
      if (page === "universitarios") {
        base.study = s.setting("university", universityDefault);
        const published = s
          .all("study_items")
          .filter((v) => v.status === "published");
        if (published.length) {
          base.study.content = structuredClone(base.study.content || studySeed);
          for (let i = 0; i < published.length; i += 10) {
            const items = published.slice(i, i + 10);
            base.study.content.stages.push({
              id:
                "banco-" + items.map((v) => v.id + "v" + v.revision).join("-"),
              title: "Desafios do banco · " + (Math.floor(i / 10) + 1),
              area: "Conhecimentos gerais",
              xp: 60,
              coins: 25,
              questions: items.map((v) => ({ ...v.data, id: "banco-" + v.id })),
            });
          }
        }
        return base;
      }
      if (
        [
          "privacidade",
          "lgpd",
          "termos-de-uso",
          "cookies",
          "termos-fotos",
          "termos-convites",
          "termos-participacao",
          "autorizacao-imagem",
        ].includes(page)
      ) {
        const doc = s.setting("legal_published", {});
        base.document = doc[page]
          ? {
              body: doc[page],
              version: digest(doc),
              published_at: s.setting("legal_published_at", ""),
              profile: s.setting("legal_profile", {}),
              labels: {
                controller: "Controlador",
                privacy_email: "Contato de privacidade",
              },
            }
          : null;
      }
      return base;
    });
    res
      .type("html")
      .send(render(data, page === "universitarios" ? "university" : "public"));
  }
  if (!production && process.env.REVIEW_UI === "1")
    router.get("/__review", (req, res) =>
      res.type("html").send(
        render(
          {
            section: "overview",
            season: 2026,
            csrf: "demo-readonly",
            user: {
              id: "audit-demo",
              name: "Equipe de demonstração",
              role: "admin",
            },
            siteName: "Grupo Se Ligue",
            brand: "Grupo Se Ligue",
            logo: "assets/home/logo-2027.png",
            guardianReady: true,
          },
          "review",
        ),
      ),
    );
  if (!production && process.env.REVIEW_UI === "1")
    router.get("/__review-mobile", (req, res) =>
      res
        .type("html")
        .send(
          '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Revisão responsiva · 390 px</title><body style="margin:0;padding:24px;background:#e7eaf0;font-family:system-ui"><p>Dashboard real · viewport de 390 × 844 px · dados fictícios</p><iframe title="Dashboard mobile" src="__review" style="width:390px;height:844px;border:1px solid #ccd3dd;border-radius:12px;background:white"></iframe></body></html>',
        ),
    );
  router.get("/design-system", (req, res) =>
    res
      .type("html")
      .send(render({ title: "Se Ligue Workspace · Design system" }, "design")),
  );
  router.get(
    ["/setup", "/cadastro", "/cadastro.php", "/install.php"],
    async (req, res) => {
      const installed = await store.read((s) => s.all("users").length);
      if (installed) return res.redirect(basePath + "/login");
      return page(req, res, "cadastro");
    },
  );
  router.post(
    ["/setup", "/cadastro", "/cadastro.php", "/install.php"],
    async (req, res) => {
      rate(req, "setup", 5);
      await store.transaction((s) => {
        if (s.all("users").length)
          fail(
            "A instalação já possui acesso. Use a recuperação de senha.",
            409,
          );
        const password = passwordHash(req.body.password);
        const u = s.add("users", {
          name: String(req.body.name || "")
            .trim()
            .slice(0, 180),
          email: String(req.body.email || "")
            .toLowerCase()
            .trim(),
          password,
          role: "admin",
          active: 1,
          created_at: now(),
        });
        if (!u.name || !/^\S+@\S+\.\S+$/.test(u.email))
          fail("Preencha nome e e-mail válidos.");
        s.put("seasons", yearNow(), {
          id: yearNow(),
          year: yearNow(),
          archived: false,
        });
      });
      res.redirect(303, basePath + "/login");
    },
  );
  router.get(["/login", "/login.php"], async (req, res) => {
    if (req.ctx.user) return res.redirect(basePath + "/dashboard");
    if (!(await store.read((s) => s.all("users").length)))
      return res.redirect(basePath + "/setup");
    return page(req, res, "login");
  });
  router.post(["/login", "/login.php"], async (req, res) => {
    rate(req, "login", 10);
    const u = await store.read((s) =>
      s.all("users").find(
        (u) =>
          u.active &&
          u.email.toLowerCase() ===
            String(req.body.email || "")
              .toLowerCase()
              .trim(),
      ),
    );
    if (!u || !passwordVerify(req.body.password, u.password))
      return page(req, res, "login", { error: "E-mail ou senha incorretos." });
    const raw = token(),
      csrf = token();
    await store.transaction((s) => {
      s.remove("sessions", req.ctx.sessionId);
      s.put("sessions", digest(raw), {
        id: digest(raw),
        csrf,
        user_id: u.id,
        season: req.ctx.season,
        expires: Date.now() + 8 * 3600000,
        created_at: now(),
        agent: String(req.headers["user-agent"] || "").slice(0, 250),
      });
    });
    res.cookie(cookieName, raw, {
      httpOnly: true,
      sameSite: "lax",
      secure: production || publicUrl.protocol === "https:",
      path: basePath || "/",
      maxAge: 8 * 3600000,
    });
    res.redirect(303, basePath + "/dashboard");
  });
  router.get(["/recuperar-senha", "/recuperar-senha.php"], (req, res) =>
    page(req, res, "recuperar-senha"),
  );
  router.post(
    ["/recuperar-senha", "/recuperar-senha.php"],
    async (req, res) => {
      rate(req, "recover", 5);
      await store.transaction((s) => {
        const u = s.all("users").find(
          (v) =>
            v.active &&
            v.email.toLowerCase() ===
              String(req.body.email || "")
                .toLowerCase()
                .trim(),
        );
        if (u) {
          const raw = token(),
            id = digest(raw);
          s.put("password_resets", id, {
            id,
            user_id: u.id,
            expires: Date.now() + 1800000,
          });
          s.add("mail_queue", {
            season: req.ctx.season,
            event: "password_reset",
            to: u.email,
            subject: "Redefinir acesso · Se Ligue",
            body:
              "Use este link privado em até 30 minutos: " +
              req.ctx.publicUrl +
              "/redefinir-senha.php?token=" +
              raw,
            status: "pending",
            attempts: 0,
            created_at: now(),
          });
        }
      });
      return page(req, res, "recuperar-senha", {
        notice:
          "Se houver uma conta ativa para este e-mail, o link será enviado pelo serviço de e-mails configurado.",
      });
    },
  );
  router.get(["/redefinir-senha", "/redefinir-senha.php"], async (req, res) => {
    const raw = String(req.query.token || ""),
      r = await store.read((s) => s.get("password_resets", digest(raw)));
    return page(req, res, "redefinir-senha", {
      valid: !!r && r.expires > Date.now(),
      token: raw,
      done: false,
    });
  });
  router.post(
    ["/redefinir-senha", "/redefinir-senha.php"],
    async (req, res) => {
      rate(req, "reset", 10);
      await store.transaction((s) => {
        const r = s.get(
          "password_resets",
          digest(String(req.body.token || "")),
        );
        if (!r || r.expires < Date.now())
          fail("Link inválido ou expirado. Solicite outro.", 409);
        const u = s.get("users", r.user_id);
        if (!u?.active) fail("Conta indisponível.", 409);
        s.put("users", u.id, {
          ...u,
          password: passwordHash(req.body.password),
        });
        for (const v of s.all("sessions"))
          if (v.user_id === u.id) s.remove("sessions", v.id);
        for (const v of s.all("password_resets"))
          if (v.user_id === u.id) s.remove("password_resets", v.id);
      });
      return page(req, res, "redefinir-senha", {
        done: true,
        valid: true,
        notice: "Senha redefinida. Entre novamente.",
      });
    },
  );
  router.post(["/logout", "/logout.php"], async (req, res) => {
    await store.transaction((s) => s.remove("sessions", req.ctx.sessionId));
    res.clearCookie(cookieName, { path: basePath || "/" });
    res.redirect(303, basePath + "/login");
  });
  async function api(req, res) {
    const action = String(req.query.action || "");
    let ctx = { ...req.ctx, action, dataDir, file: req.file, files: req.files?.photos || [] },
      d = { ...req.query, ...req.body };
    if (req.path.startsWith("/directory")) ctx.action = "directory_" + action;
    if (!req.ctx.user) rate(req, "public-api", 150);
    if (action === "mail_queue_process") {
      requireUser(ctx, "admin");
      if (req.method !== "POST") fail("Método não permitido.", 405);
      return res.json(await runMail(store, dataDir, 1));
    }
    // WhatsApp: testar conexão (sem enviar mensagem) e processar a fila
    // agora. Fora da transação da store, como o mail_queue_process, para a
    // chamada de rede não segurar o lock.
    if (action === "whatsapp_test_connection") {
      requireUser(ctx, "admin");
      if (req.method !== "POST") fail("Método não permitido.", 405);
      rate(req, "whatsapp-test", 10);
      return res.json(
        await testWhatsappConnection(waConfig, { fetchImpl: waFetch }),
      );
    }
    if (action === "whatsapp_process_now") {
      requireUser(ctx, "admin");
      if (req.method !== "POST") fail("Método não permitido.", 405);
      rate(req, "whatsapp-process", 20);
      return res.json(
        await processWhatsappQueue(store, {
          config: waConfig,
          fetchImpl: waFetch,
        }),
      );
    }
    if (action === "study_bank_check") {
      requireUser(ctx, "admin");
      if (req.method !== "POST") fail("Método não permitido.", 405);
      rate(req, "source-check", 6);
      return res.json({
        message: "Fonte verificada. Nada foi importado ou publicado.",
        result: await checkSource(store, d.id),
      });
    }
    if (action === "wp_package_prepare") {
      requireUser(ctx, "admin");
      if (req.method !== "POST") fail("Método não permitido.", 405);
      return res.json(await preparePackage(store, ctx, req.file, dataDir));
    }
    if (
      ["wp_package_start", "wp_package_step", "wp_package_pause"].includes(
        action,
      )
    ) {
      const options =
        action === "wp_package_step"
          ? {
              buckets: [
                "import_packages",
                "contacts",
                "contact_import_links",
                "import_batches",
              ],
              writeOnlyBuckets: ["legacy"],
            }
          : { buckets: ["import_packages"] };
      return res.json(
        await store.transaction(
          (s) => dispatch(ctx.action, s, ctx, d),
          options,
        ),
      );
    }
    if (action === "wp_package_report")
      res.attachment(
        "importacao-completa-" +
          String(d.id).replace(/[^a-f0-9]/g, "") +
          ".json",
      );
    if (action === "wp_import_preview") {
      requireUser(ctx, "admin");
      if (req.method !== "POST") fail("Método não permitido.", 405);
      return res.json(
        await migrationPreview(store, ctx, req.file, dataDir, req.body),
      );
    }
    if (action === "wp_contacts_exporter") {
      requireUser(ctx, "admin");
      if (req.method !== "GET") fail("Método não permitido.", 405);
      return res.download(
        resolve(root, "docs", "se-ligue-exportador-geral.zip"),
        "se-ligue-exportador-geral.zip",
      );
    }
    if (["wp_import_example", "wp_import_schema"].includes(action)) {
      requireUser(ctx, "admin");
      if (req.method !== "GET") fail("Método não permitido.", 405);
      const filename = action.endsWith("example")
        ? "wordpress-export-example.json"
        : "wordpress-export.schema.json";
      return res.download(resolve(root, "docs", filename), filename);
    }
    const response = ctx.write
      ? await store.transaction(async (s) => {
          if (
            [
              "register",
              "authorize",
              "contract",
              "guest_public",
              "fejef_submit",
            ].includes(ctx.action) &&
            // Autorização/contratação reaproveitando o endereço da inscrição:
            // os campos ficam escondidos na tela e o endereço vem do cadastro
            // (validado no dispatch). Exigir aqui travava o caminho padrão
            // apontando para campo invisível.
            !(
              ["authorize", "contract"].includes(ctx.action) &&
              ["1", "on", true, 1].includes(d.use_registered_address)
            )
          ) {
            for (const field of ["street", "number", "district", "city"])
              if (!String(d[field] || "").trim())
                fail("Preencha o endereço completo: rua, número, bairro e cidade.");
            const city = verifyCity(d.city, d.state || d.uf);
            d.city = city.city;
            d.state = city.uf;
            const district = String(d.district).trim();
            if (
              !s
                .all("location_aliases")
                .some(
                  (v) =>
                    v.city === d.city &&
                    v.kind === "district" &&
                    v.canonical === district,
                ) &&
              !s
                .all("district_pending")
                .some((v) => v.city === d.city && v.district === district)
            )
              s.add("district_pending", {
                city: d.city,
                district,
                created_at: now(),
              });
          }
          const out = await dispatch(ctx.action, s, ctx, d);
          if (["register", "save_student"].includes(ctx.action) && out.id)
            queueEvent(s, ctx, "student_registered", s.get("students", out.id));
          if (["authorize", "contract"].includes(ctx.action) && out.id) {
            const st = s.get("students", Number(d.student_id));
            queueEvent(
              s,
              ctx,
              ctx.action === "authorize"
                ? "authorization_received"
                : "contract_created",
              { ...st, email: d.email || st.email },
            );
          }
          return out;
        })
      : await store.read((s) => dispatch(ctx.action, s, ctx, d), {
          buckets: readBuckets(ctx.action, d),
        });
    if (response?._download) {
      const x = response._download;
      res.attachment(x.filename).type(x.mime);
      return res.send(Buffer.from(x.data, "base64"));
    }
    if (action === "wp_import_report") {
      res.attachment(
        "importacao-" +
          String(req.query.id).replace(/[^a-z0-9_-]/gi, "") +
          ".json",
      );
    }
    res.json(response);
  }
  router.post(
    ["/api", "/api.php", "/directory-api", "/directory-api.php"],
    (req, res, next) => {
      if (req.query.action === "wp_package_prepare") {
        try {
          requireUser(req.ctx, "admin");
        } catch (e) {
          return next(e);
        }
        return packageUpload.single("file")(req, res, next);
      }
      return upload.fields([
        { name: "file", maxCount: 1 },
        { name: "backup", maxCount: 1 },
        { name: "image", maxCount: 1 },
        { name: "photos", maxCount: 60 },
      ])(req, res, next);
    },
    (req, res, next) => {
      req.file =
        req.file ||
        req.files?.file?.[0] ||
        req.files?.backup?.[0] ||
        req.files?.image?.[0];
      next();
    },
    api,
  );
  router.get(["/api", "/api.php", "/directory-api", "/directory-api.php"], api);
  router.get(["/home-theme", "/home-theme.php"], (req, res) =>
    res.type("css").send(":root{--site-primary:#0065bf;--site-accent:#a0cf00}"),
  );
  router.get("/", (req, res) => page(req, res, "index"));
  router.get(["/home-preview", "/home-preview.php"], (req, res) => {
    requireUser(req.ctx, "admin");
    return page(req, res, "index", {}, true);
  });
  router.get(["/contrato-pdf", "/contrato-pdf.php"], async (req, res) => {
    requireUser(req.ctx, "photos");
    const { contractPdf } = await import("./tickets.mjs");
    const result = await store.read((s) =>
      contractPdf(s, req.ctx, req.query.id),
    );
    res
      .type("application/pdf")
      .attachment(result.filename)
      .send(Buffer.from(result.pdf, "base64"));
  });
  router.get("/{*path}", async (req, res) => {
    const path = String(req.params.path || "").replaceAll(",", "/");
    if (path.includes("/") || path.includes(".."))
      fail("Página não encontrada.", 404);
    const name = path.replace(/\.php$/, "");
    if (privateRoutes[name]) {
      if (!req.ctx.user) return res.redirect(basePath + "/login");
      const data = await store.read((s) => {
        const h = homeData(s);
        return {
          section: privateRoutes[name] === "pages" && typeof req.query.conteudo === "string" && req.query.conteudo.trim()
            ? "page-editor"
            : privateRoutes[name],
          csrf: req.ctx.csrf,
          user: publicUser(req.ctx.user),
          season: req.ctx.season,
          siteName: "Grupo Se Ligue",
          brand: h.brand,
          logo: h.logo,
          guardianReady: true,
        };
      });
      return res.type("html").send(render(data, "panel"));
    }
    if (name === "index") return page(req, res, "index");
    if (
      pageTitles[name] ||
      [
        "universitarios",
        "fejef",
        "fejef-voluntario",
        "fejef-visitante",
        "privacidade-fejef",
        "privacidade",
        "lgpd",
        "termos-de-uso",
        "cookies",
        "termos-fotos",
        "termos-convites",
        "termos-participacao",
        "autorizacao-imagem",
      ].includes(name)
    )
      return page(req, res, name);
    fail("Página não encontrada.", 404);
  });
  app.use(basePath || "/", router);
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const code = err.status || (err.code === "LIMIT_FILE_SIZE" && 413) || 500;
    const message =
      code === 500
        ? "Não foi possível concluir a operação. Confira os registros do servidor."
        : err.message;
    if (code === 500) console.error("Se Ligue request:", err.message);
    if (req.path.includes("api")) res.status(code).json({ error: message });
    else
      res
        .status(code)
        .type("html")
        .send(
          '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><h1>Se Ligue</h1><p>' +
            escapeHtml(message) +
            "</p></html>",
        );
  });
  // Envio automático da fila: só com a Cloud API configurada no servidor.
  // Sem configuração, nenhum timer roda e a fila fica guardada como antes.
  let whatsappTimer = null;
  if (waConfig.configured && options.whatsapp?.worker !== false) {
    let running = false;
    const tick = async () => {
      if (running) return;
      running = true;
      try {
        await processWhatsappQueue(store, {
          config: waConfig,
          fetchImpl: waFetch,
        });
      } catch {
        console.error("Se Ligue WhatsApp: falha ao processar a fila.");
      } finally {
        running = false;
      }
    };
    whatsappTimer = setInterval(tick, options.whatsapp?.intervalMs || 20000);
    whatsappTimer.unref?.();
    setImmediate(tick);
  }
  return { app, store, basePath, whatsappTimer };
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const { app } = await createApp();
  const portArg = process.argv.indexOf("--port");
  const port = Number(
    process.env.PORT || (portArg >= 0 ? process.argv[portArg + 1] : 3000),
  );
  app.listen(port, "0.0.0.0", () =>
    console.log("Se Ligue Node pronto na porta " + port),
  );
}
