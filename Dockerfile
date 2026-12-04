FROM nginx:alpine

COPY magra-de-verdade/dist/ /usr/share/nginx/html/
COPY dashboard-aline-ca1/index.html dashboard-aline-ca1/app.js dashboard-aline-ca1/style.css /usr/share/nginx/html/dashboard-aline-ca1/

EXPOSE 80
