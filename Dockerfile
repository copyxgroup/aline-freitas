FROM node:22-alpine
RUN apk add --no-cache nginx && mkdir -p /run/nginx /usr/share/nginx/html

COPY . /tmp/repo

RUN cp -r /tmp/repo/magra-de-verdade/dist/. /usr/share/nginx/html/ \
 && for dir in /tmp/repo/*/; do \
      name=$(basename "$dir"); \
      if [ "$name" != "dashboard-aline-ca1" ] && [ "$name" != "magra-de-verdade" ]; then \
        mkdir -p "/usr/share/nginx/html/$name"; \
        if [ -d "${dir}dist" ]; then \
          cp -r "${dir}dist/." "/usr/share/nginx/html/$name/"; \
        else \
          cp -r "${dir}." "/usr/share/nginx/html/$name/"; \
        fi; \
      fi; \
    done

WORKDIR /opt/painel
RUN cp -r /tmp/repo/dashboard-aline-ca1/. ./ \
 && cp ./deploy-nginx/painel.conf /etc/nginx/http.d/default.conf \
 && cp ./deploy-nginx/iniciar.sh ./iniciar.sh \
 && rm -rf /tmp/repo \
 && sed -i 's/\r$//' ./iniciar.sh \
 && chmod +x ./iniciar.sh \
 && nginx -t

ENV PORT=3000 HOST=127.0.0.1 DASHBOARD_AUTO_SYNC=1 DASHBOARD_LOCAL_PREVIEW=0
EXPOSE 80
CMD ["env", "PORT=3000", "HOST=127.0.0.1", "sh", "/opt/painel/iniciar.sh"]
