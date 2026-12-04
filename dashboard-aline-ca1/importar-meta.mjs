const inicio = "2026-11-21";
const hoje = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
const [fim = hoje, primeiro = inicio] = process.argv.slice(2);
const { SUPABASE_URL, META_SYNC_SECRET_ALINE_FREITAS } = process.env;

function dataValida(data) {
  return /^\d{4}-\d{2}-\d{2}$/.test(data) && Number.isFinite(Date.parse(data))
    && new Date(data).toISOString().slice(0, 10) === data;
}

if (!dataValida(primeiro) || !dataValida(fim) || primeiro < inicio || primeiro > fim || fim > hoje) {
  throw new Error("Informe um intervalo válido a partir de 21/11/2026 e até hoje.");
}
if (!SUPABASE_URL || !META_SYNC_SECRET_ALINE_FREITAS) {
  throw new Error("Configure SUPABASE_URL e META_SYNC_SECRET_ALINE_FREITAS no .env.");
}

const endpoint = new URL("/functions/v1/meta-aline-sincronizar", SUPABASE_URL);
const fusoIndependente = 86400000;
for (let dia = Date.parse(primeiro); dia <= Date.parse(fim); dia += fusoIndependente) {
  const data = new Date(dia).toISOString().slice(0, 10);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-sync-secret": META_SYNC_SECRET_ALINE_FREITAS,
    },
    body: JSON.stringify({ data, gravar: true }),
    signal: AbortSignal.timeout(45000),
  }).catch(() => null);
  const resultado = await response?.json().catch(() => null);
  if (!response?.ok || !resultado?.ok || !Array.isArray(resultado.resultados)) {
    console.error(data, "Falha na importação. HTTP", response?.status ?? "indisponível");
    for (const linha of resultado?.resultados ?? []) {
      console.error(linha.nome, linha.status, linha.codigo ?? "");
    }
    process.exitCode = 1;
    break;
  }
  const salvas = resultado.resultados.filter((conta) => conta.status === "salvo").length;
  const vazias = resultado.resultados.filter((conta) => conta.status === "sem_dados").length;
  console.log(data, "contas com gasto gravado:", salvas, "contas sem registros:", vazias);
}
