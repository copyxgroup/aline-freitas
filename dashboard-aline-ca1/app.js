const projectStart = "2026-11-21";
const $ = (id) => document.getElementById(id);
const cash = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const format = (value) => value == null ? "—" : cash.format(value / 100);
const dateLabel = (date) => date.split("-").reverse().join("/");
const iso = (date) => date.toISOString().slice(0, 10);
const metrics = [
  ["Gastos", "trafego", "Meta Ads · em reais"],
  ["Imposto", "imposto", "Fechamento diário"],
  ["Vendas", "vendas", "Hubla · faturas pagas"],
  ["Faturamento Bruto", "faturamento", "Hubla · antes de descontos operacionais"],
  ["Lucro", "lucro", "Resultado do período"],
];
const keys = metrics.map(([, key]) => key);
const demo = [
  [50800, 9420, 11, 157000], [71200, 13140, 15, 219000],
  [61000, 10800, 12, 180000], [86500, 15240, 17, 254000],
  [71500, 12900, 14, 215000], [98000, 18540, 21, 309000],
  [52365, 11280, 13, 188000],
].map(([trafego, imposto, vendas, faturamento], i) => ({
  data: iso(new Date(Date.UTC(2026, 11, i - 2))), trafego, imposto, vendas,
  faturamento, lucro: faturamento - trafego - imposto - vendas * 800,
}));
let rows = [];
let live = false;
let syncEnabled = false;
let loadVersion = 0;
let loadedPeriod = "";

function valueText(key, value) {
  return key === "vendas" && value != null ? value.toLocaleString("pt-BR") : format(value);
}

const percent = new Intl.NumberFormat("pt-BR", {
  style: "percent", maximumFractionDigits: 1,
});

function totalFor(key) {
  return rows.length && rows.every((row) => row[key] != null)
    ? rows.reduce((sum, row) => sum + Number(row[key]), 0)
    : null;
}

function metricCard(label, value, source, highlight = false) {
  const card = document.createElement("article");
  card.className = highlight ? "card roi" : "card";
  for (const [tag, text] of [["span", label], ["strong", value], ["small", source]]) {
    const item = document.createElement(tag);
    item.textContent = text;
    card.append(item);
  }
  return card;
}

function render() {
  const gastos = totalFor("trafego");
  const lucro = totalFor("lucro");
  const roi = gastos > 0 && lucro != null ? percent.format(lucro / gastos) : "—";
  const roiSource = gastos === 0
    ? "Sem gasto no período"
    : gastos == null || lucro == null
    ? "Aguardando gastos e lucro do período"
    : "Lucro ÷ gastos de tráfego";
  const cards = new Map(metrics.map(([label, key, source]) => {
    const total = totalFor(key);
    const card = metricCard(label, valueText(key, total), source);
    if (key === "lucro" && total != null && total !== 0) {
      card.classList.add(total > 0 ? "profit-positive" : "profit-negative");
    }
    return [key, card];
  }));
  $("summary").replaceChildren(
    cards.get("lucro"),
    metricCard("ROI sobre mídia", roi, roiSource, true),
    cards.get("vendas"),
    cards.get("faturamento"),
    cards.get("trafego"),
    cards.get("imposto"),
  );
  $("rows").replaceChildren(...[...rows].reverse().map((row) => {
    const tr = document.createElement("tr");
    const date = document.createElement("th");
    date.scope = "row";
    date.textContent = dateLabel(row.data);
    tr.append(date);
    for (const [label, key] of metrics) {
      const cell = tr.insertCell();
      cell.dataset.label = label;
      cell.textContent = valueText(key, row[key]);
      if (row[key] < 0) cell.className = "negative";
    }
    return tr;
  }));
  const max = Math.max(1, ...rows.flatMap((row) => [row.faturamento ?? 0, row.trafego ?? 0]));
  $("chart").replaceChildren(...rows.map((row) => {
    const day = document.createElement("div");
    day.className = "day";
    day.title = dateLabel(row.data) + " · Faturamento " + format(row.faturamento) + " · Gastos " + format(row.trafego);
    const bars = document.createElement("div");
    bars.className = "bars";
    for (const value of [row.faturamento, row.trafego]) {
      const bar = document.createElement("div");
      bar.className = "bar";
      bar.style.height = (100 * (value ?? 0) / max) + "%";
      bars.append(bar);
    }
    day.append(bars, dateLabel(row.data).slice(0, 5));
    return day;
  }));
  $("period").textContent = rows.length
    ? dateLabel(rows[0].data) + " a " + dateLabel(rows.at(-1).data)
    : "Sem registros para este período";
  $("notes").textContent = "— indica dado pendente ou indisponível. Lucro desconta investimento, imposto, reembolsos e os demais custos lançados.";
  $("csv").disabled = !rows.length;
}

async function load() {
  const version = ++loadVersion;
  const from = $("from").value;
  const to = $("to").value;
  $("notice").hidden = true;
  $("refresh").disabled = false;
  $("refresh-status").textContent = "";
  if (!from || !to || from < projectStart || from > to) {
    rows = [];
    render();
    $("notice").textContent = "Escolha um período válido a partir de 21/11/2026.";
    $("notice").hidden = false;
    return;
  }
  const period = from + "/" + to;
  $("refresh").disabled = true;
  $("refresh-status").textContent = "Atualizando…";
  try {
    const response = live
      ? await fetch("api/daily?" + new URLSearchParams({ from, to }), { cache: "no-store" })
      : null;
    if (response && !response.ok) throw new Error("Falha ao consultar dados");
    const next = response ? await response.json() : demo.filter((row) => row.data >= from && row.data <= to);
    if (version !== loadVersion) return;
    rows = next;
    loadedPeriod = period;
    $("refresh-status").textContent = live
      ? "Consultado às " + new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date()) + " (Brasília)"
      : "Dados de demonstração";
  } catch {
    if (version !== loadVersion) return;
    if (loadedPeriod !== period) rows = [];
    $("refresh-status").textContent = "";
    $("notice").textContent = "Não foi possível atualizar o fechamento. Tente novamente.";
    $("notice").hidden = false;
  } finally {
    if (version === loadVersion) $("refresh").disabled = false;
  }
  render();
}

function preset(days) {
  const end = live
    ? new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date())
    : "2026-12-04";
  $("to").value = end;
  const windowStart = days === "inicio"
    ? projectStart
    : iso(new Date(Date.parse(end) - (days - 1) * 86400000));
  $("from").value = days === "inicio" || windowStart < projectStart ? projectStart : windowStart;
  for (const button of document.querySelectorAll("[data-days]")) {
    button.setAttribute("aria-pressed", String(button.dataset.days === String(days)));
  }
  return load();
}

$("filter").addEventListener("submit", (event) => {
  event.preventDefault();
  for (const button of document.querySelectorAll("[data-days]")) button.setAttribute("aria-pressed", "false");
  load();
});
for (const button of document.querySelectorAll("[data-days]")) {
  button.addEventListener("click", () => preset(button.dataset.days === "inicio" ? "inicio" : Number(button.dataset.days)));
}
function refresh() {
  if ($("refresh").disabled) return;
  const selected = document.querySelector("[data-days][aria-pressed=true]");
  if (selected) return preset(selected.dataset.days === "inicio" ? "inicio" : Number(selected.dataset.days));
  return load();
}

$("refresh").addEventListener("click", async () => {
  if (!syncEnabled) return refresh();
  $("refresh").disabled = true;
  $("refresh-status").textContent = "Buscando gastos na Meta…";
  let failed = false;
  try {
    const response = await fetch("api/refresh", {
      method: "POST",
      headers: { "X-Painel-Refresh": "1" },
    });
    failed = !response.ok;
  } catch {
    failed = true;
  } finally {
    $("refresh").disabled = false;
  }
  await refresh();
  if (failed && $("notice").hidden) {
    $("notice").textContent = "A Meta não atualizou agora. Exibindo os dados salvos.";
    $("notice").hidden = false;
  }
});
$("csv").addEventListener("click", () => {
  const header = ["Data", ...metrics.map(([label]) => label)];
  const lines = [...rows].reverse().map((row) => [
    dateLabel(row.data),
    ...keys.map((key) => row[key] == null ? "" : key === "vendas" ? row[key] : (row[key] / 100).toFixed(2).replace(".", ",")),
  ]);
  const csv = "\ufeff" + [header, ...lines].map((line) => line.join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "fechamento-aline-freitas" + (live ? "" : "-demonstracao") + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
async function start() {
  if (location.protocol !== "file:") {
    try {
      const response = await fetch("api/config", { cache: "no-store" });
      if (response.ok) {
        const config = await response.json();
        live = config.live === true;
        syncEnabled = live && config.syncEnabled === true;
      }
    } catch { /* A prévia estática funciona com dados fictícios. */ }
  }
  $("mode").textContent = live ? "Supabase · Hubla e Meta Ads" : "Dados de demonstração";
  preset(live ? "inicio" : 7);
  if (live) setInterval(() => {
    if (!document.hidden) refresh();
  }, 60 * 1000);
}
start();
