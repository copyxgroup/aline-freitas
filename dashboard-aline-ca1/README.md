# Painel financeiro da Dra. Aline Freitas

Abra `public/index.html` para ver a demonstração ou execute `npm start` com Node.js 22+. As amostras são fictícias.

## Conectar ao Supabase

1. Execute `dashboard.sql` no projeto que já recebe as faturas em `hubla_vendas` e os gastos em `meta_gasto_diario_aline`.
2. Copie `.env.example` para `.env`. Preencha a URL e uma chave de servidor do Supabase, além de usuário e senha fortes para o painel. A chave é lida somente pelo servidor. Hospede o modo real atrás de HTTPS.
3. Execute `npm start`. O modo real pede autenticação do navegador. Para publicar, use um host que rode Node.js. GitHub armazena o código. GitHub Pages serve apenas a demonstração estática.
4. Em `aline_cotacoes_diarias`, informe a cotação em BRL de cada moeda e dia. Exemplo: data 2026-12-04, moeda USD, brl_por_unidade 5.00 (exemplo fictício). O valor original da Meta fica intacto.
5. Em `aline_ajustes_diarios`, lance imposto e outros custos em centavos. Informe zero quando tiver confirmado que não houve aquele custo. Inclua taxas e comissões ainda não refletidas no bruto em outros custos para calcular lucro.

## Como os números são apurados

- **Data:** Hubla por horário de Brasília; Meta pela data de relatório das contas. Confira se os fusos das contas estão alinhados antes do fechamento.
- **Investimento:** gasto salvo pela função Meta, convertido por moeda e dia. Sem cotação para uma moeda estrangeira, o total do dia fica pendente. A rotina anterior só salva contas com linhas retornadas pela Meta. Confira a cobertura de todas as contas antes de fechar o período.
- **Vendas e faturamento bruto:** faturas pagas registradas pelo webhook da Hubla, inclusive upsells enviados. Zero significa nenhuma fatura registrada no banco para aquela data. O webhook não preenche o histórico anterior. Vendas em moeda diferente de BRL deixam o bruto pendente até definir a conversão de receita.
- **Imposto:** valor lançado diariamente. Lucro fica pendente até receber os custos, imposto e gasto convertido.
- **Lucro:** bruto menos reembolsos integrais lançados na data do estorno, gasto, imposto e custos informados. Reembolso parcial e chargeback dependem de ampliar a integração anterior.

Os agendamentos e webhooks continuam nas funções existentes. O painel lê os registros já gravados. Nenhuma credencial vai no Git.

## Início do projeto e importação histórica

O painel começa em 21/11/2026. Rode novamente `dashboard.sql` para aplicar o corte ao Supabase. Na Edge Function `meta-aline-sincronizar`, após validar a data e antes de consultar as contas, adicione `if (data < "2026-11-21") return Response.json({ erro: "O projeto começa em 21/11/2026." }, { status: 400 });`.

Confirme que as contas ativas são exclusivas da Dra. Aline. No `.env` local, informe a URL e a mesma senha `META_SYNC_SECRET_ALINE_FREITAS` usada no teste manual. Rode `node --env-file=.env importar-meta.mjs 2026-12-04` para importar de 21/11 a 04/12, inclusive. O argumento final é opcional e assume hoje. Em caso de erro, corrija a conta indicada e rode novamente. O segundo argumento opcional define a data inicial para retomar; exemplo: `node --env-file=.env importar-meta.mjs 2026-12-04 2026-11-28`. A função grava por conta e dia, evitando duplicar registros.

Para conferir a cobertura, compare cada dia do histórico com o Gerenciador. Uma resposta da Meta sem registros não grava uma linha de gasto. O webhook da Hubla cobre novos eventos; para completar os dias anteriores à ativação, exporte as faturas históricas da Hubla e concilie pelo ID da fatura.

O cartão ROI sobre mídia usa lucro do período dividido pelo gasto de tráfego convertido em BRL, exibido em porcentagem. Fica pendente se algum dia do período não tem lucro ou gasto apurado e fica indisponível quando o gasto é zero.

A opção `DASHBOARD_LOCAL_PREVIEW=1` dispensa o login exclusivamente na interface local 127.0.0.1. Para hospedar o painel, mantenha essa opção desativada e configure a autenticação e HTTPS.

## Atualização durante a prévia

Com os segredos no ambiente, execute `node --env-file=.env atualizar-painel.mjs --acompanhar` para sincronizar hoje e ontem a cada 30 minutos enquanto o processo estiver ativo. Sem a opção, roda uma vez. A rotina preenche a cotação padrão de USD (R$ 5,75) somente onde ainda não há cotação, recalcula 2% sobre o bruto diário e mantém outros custos cadastrados. A página aberta consulta o Supabase via servidor a cada minuto. Para funcionar com a nuvem desligada, use um agendador permanente na hospedagem.

## Publicar no GitHub Pages

Extraia o ZIP e suba o conteúdo no repositório. Em **Settings → Pages**, selecione **Deploy from a branch**, a branch principal e a pasta `/docs`. Essa pasta é uma demonstração estática, com dados fictícios. Para publicar dados reais, use o servidor Node.js incluído em uma hospedagem HTTPS e configure os segredos no servidor. GitHub Pages não executa o servidor Node nem a rotina da Meta.

O atalho **Hoje** usa a data de Brasília na versão conectada. **Atualizar** consulta imediatamente o período selecionado. Na página real, a releitura automática acontece a cada minuto com a aba visível. A sincronização com a Meta, configurada separadamente, roda a cada 30 minutos com o processo `atualizar-painel.mjs --acompanhar` ativo.
