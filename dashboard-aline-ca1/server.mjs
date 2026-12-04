import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createHash, timingSafeEqual } from "node:crypto";
import { atualizar } from "./atualizar-painel.mjs";

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DASHBOARD_USER, DASHBOARD_PASSWORD } = process.env;
const localPreview = process.env.DASHBOARD_LOCAL_PREVIEW === "1";
const live = Boolean(SUPABASE_URL || SUPABASE_SERVICE_ROLE_KEY);
if (live && (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || (!localPreview && (!DASHBOARD_USER || !DASHBOARD_PASSWORD)))) {
  throw new Error("Preencha as quatro variáveis do modo com Supabase.");
}
const hash = (value) => createHash("sha256").update(value).digest();
const auth = live && !localPreview ? hash("Basic " + Buffer.from(DASHBOARD_USER + ":" + DASHBOARD_PASSWORD).toString("base64")) : null;
const syncEnabled = live && Boolean(process.env.META_SYNC_SECRET_ALINE_FREITAS);
let currentSync;
let lastSync = 0;

function synchronize() {
  if (currentSync) return currentSync;
  if (Date.now() - lastSync < 30_000) return Promise.resolve();
  currentSync = atualizar().then(() => { lastSync = Date.now(); }).finally(() => {
    currentSync = undefined;
  });
  return currentSync;
}

if (syncEnabled && process.env.DASHBOARD_AUTO_SYNC === "1") {
  const scheduled = () => synchronize().catch((error) =>
    console.error("Sincronização do painel:", error.message)
  );
  scheduled();
  setInterval(scheduled, 30 * 60 * 1000).unref();
}

const files = new Map([
  ["/", ["index.html", "text/html"]],
  ["/index.html", ["index.html", "text/html"]],
  ["/style.css", ["style.css", "text/css"]],
  ["/app.js", ["app.js", "text/javascript"]],
]);
const validDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value ?? "")
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;

createServer(async (request, response) => {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'");
  const json = (status, payload) => {
    response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
    response.end(JSON.stringify(payload));
  };
  if (auth && !timingSafeEqual(auth, hash(request.headers.authorization ?? ""))) {
    response.setHeader("WWW-Authenticate", 'Basic realm="Painel financeiro"');
    return json(401, { erro: "Credenciais necessárias." });
  }
  try {
    const url = new URL(request.url, "http://localhost");
    if (request.method === "POST" && url.pathname === "/api/refresh") {
      if (!syncEnabled) return json(503, { erro: "Sincronização ainda não configurada." });
      if (request.headers["x-painel-refresh"] !== "1") {
        return json(403, { erro: "Chamada de atualização inválida." });
      }
      await synchronize();
      return json(200, { ok: true });
    }
    if (request.method !== "GET") return json(405, { erro: "Use GET." });
    if (url.pathname === "/api/config") return json(200, { live, syncEnabled });
    if (url.pathname === "/api/daily" && live) {
      const from = url.searchParams.get("from");
      const to = url.searchParams.get("to");
      if (!validDate(from) || !validDate(to) || from < "2026-11-21" || from > to) {
        return json(400, { erro: "Período inválido." });
      }
      const day = 86400000;
      const window = 90 * day;
      const end = Date.parse(to);
      const dateKey = (value) => new Date(value).toISOString().slice(0, 10);
      const rows = [];
      for (let start = Date.parse(from); start <= end; start += window) {
        const upstream = await fetch(new URL("/rest/v1/rpc/aline_fechamento_diario", SUPABASE_URL), {
          method: "POST",
          headers: {
            apikey: SUPABASE_SERVICE_ROLE_KEY,
            ...(SUPABASE_SERVICE_ROLE_KEY.startsWith("eyJ") ? { Authorization: "Bearer " + SUPABASE_SERVICE_ROLE_KEY } : {}),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ p_inicio: dateKey(start), p_fim: dateKey(Math.min(end, start + window - day)) }),
          signal: AbortSignal.timeout(12_000),
        });
        if (!upstream.ok) {
          console.error("Supabase HTTP", upstream.status);
          return json(502, { erro: "Não foi possível consultar o Supabase." });
        }
        rows.push(...await upstream.json());
      }
      return json(200, rows);
    }
    const file = files.get(url.pathname);
    if (!file) return json(404, { erro: "Página não encontrada." });
    const content = await readFile(new URL("./public/" + file[0], import.meta.url));
    response.writeHead(200, { "Content-Type": file[1] + "; charset=utf-8" });
    response.end(content);
  } catch (error) {
    console.error(error.name);
    json(500, { erro: "Não foi possível carregar o painel." });
  }
}).listen(Number(process.env.PORT || 3000), localPreview ? "127.0.0.1" : (process.env.HOST || "0.0.0.0"));
