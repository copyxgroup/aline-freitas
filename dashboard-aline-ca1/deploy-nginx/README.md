# Ativar o dashboard real no domínio

No repositório que hospeda a página atual, atualize os arquivos da pasta `dashboard-aline-ca1` com o conteúdo deste projeto. Use o conteúdo de `deploy-nginx/Dockerfile` no Dockerfile da raiz do repositório. O deploy continua usando a raiz do repositório como contexto do Docker.

Na hospedagem, configure as variáveis `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `META_SYNC_SECRET_ALINE_FREITAS`, `DASHBOARD_USER` e `DASHBOARD_PASSWORD`. As credenciais ficam na hospedagem. Mantenha HTTPS no domínio. O container serve a página atual e encaminha `/dashboard-aline-ca1/` ao painel autenticado. A rota sem barra redireciona.

A atualização manual sincroniza hoje e ontem na Meta e depois relê o filtro em tela. A rotina automática sincroniza a cada 30 minutos enquanto o container estiver ativo. Vendas continuam chegando pelo webhook da Hubla. Após migrar, desligue o processo temporário que roda no Desktop da nuvem para evitar consultas duplicadas.
