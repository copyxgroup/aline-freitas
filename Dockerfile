FROM node:22-alpine
RUN apk add --no-cache nginx && mkdir -p /run/nginx
COPY magra-de-verdade/dist/ /usr/share/nginx/html/
WORKDIR /opt/painel
COPY dashboard-aline-ca1/server.mjs dashboard-aline-ca1/atualizar-painel.mjs ./
COPY dashboard-aline-ca1/public/ ./public/
COPY dashboard-aline-ca1/deploy-nginx/painel.conf /etc/nginx/http.d/default.conf
COPY dashboard-aline-ca1/deploy-nginx/iniciar.sh ./iniciar.sh
RUN sed -i 's/\r$//' ./iniciar.sh && chmod +x ./iniciar.sh && nginx -t
ENV PORT=3000 HOST=127.0.0.1 DASHBOARD_AUTO_SYNC=1 DASHBOARD_LOCAL_PREVIEW=0
EXPOSE 80
CMD ["env", "PORT=3000", "HOST=127.0.0.1", "sh", "/opt/painel/iniciar.sh"]
