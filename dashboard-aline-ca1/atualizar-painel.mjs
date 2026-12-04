import { pathToFileURL } from "node:url";

const {
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  META_SYNC_SECRET_ALINE_FREITAS,
} = process.env;

const acompanhar = process.argv.includes("--acompanhar");
const inicioProjeto = "2026-11-21";
const diaMs = 86400000;

async function request(path, headers, body) {
  const response = await fetch(new URL(path, SUPABASE_URL), {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) throw new Error("HTTP " + response.status);
  const content = await response.text();
  return content ? JSON.parse(content) : null;
}

const api = { apikey: SUPABASE_SERVICE_ROLE_KEY };
if (SUPABASE_SERVICE_ROLE_KEY?.startsWith("eyJ")) {
  api.Authorization = "Bearer " + SUPABASE_SERVICE_ROLE_KEY;
}

export async function atualizar() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !META_SYNC_SECRET_ALINE_FREITAS) {
    throw new Error("Configure os segredos do servidor antes de sincronizar.");
  }
  const hoje = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const ontem = new Date(Date.parse(hoje) - diaMs).toISOString().slice(0, 10);
  const datas = [ontem, hoje].filter((data) => data >= inicioProjeto);

  for (const data of datas) {
    const resultado = await request("/functions/v1/meta-aline-sincronizar", {
      "x-sync-secret": META_SYNC_SECRET_ALINE_FREITAS,
    }, { data, gravar: true });
    if (!resultado?.ok) throw new Error("Sincronização da Meta: " + data);
  }

  await request("/rest/v1/aline_cotacoes_diarias?on_conflict=data,moeda", {
    ...api, Prefer: "resolution=ignore-duplicates,return=minimal",
  }, datas.map((data) => ({ data, moeda: "USD", brl_por_unidade: 5.75 })));

  const [dias, ajustes] = await Promise.all([
    request("/rest/v1/rpc/aline_fechamento_diario", api, {
      p_inicio: datas[0], p_fim: hoje,
    }),
    request("/rest/v1/aline_ajustes_diarios?select=data,outros_custos_centavos&data=in.(" + datas.join(",") + ")", api),
  ]);
  const custos = new Map(ajustes.map((item) => [item.data, item.outros_custos_centavos]));
  await request("/rest/v1/aline_ajustes_diarios?on_conflict=data", {
    ...api, Prefer: "resolution=merge-duplicates,return=minimal",
  }, dias.filter((dia) => Number.isSafeInteger(dia.faturamento)).map((dia) => ({
    data: dia.data,
    imposto_centavos: Math.round(dia.faturamento / 50),
    outros_custos_centavos: custos.get(dia.data) ?? 0,
  })));
  console.log("Atualizado:", datas.join(", "), new Date().toISOString());
}

async function executar() {
  try {
    await atualizar();
  } catch (error) {
    console.error("Falha na atualização:", error.message);
    if (!acompanhar) process.exitCode = 1;
  } finally {
    if (acompanhar) setTimeout(executar, 30 * 60 * 1000);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await executar();
}
