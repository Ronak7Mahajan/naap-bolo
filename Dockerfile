FROM nginx:1.27-alpine
RUN rm -f /etc/nginx/conf.d/default.conf /usr/share/nginx/html/index.html /usr/share/nginx/html/50x.html
COPY docker/nginx.conf /etc/nginx/conf.d/naap-bolo.conf
# showcase website at /, the app at /app/
COPY index.html /usr/share/nginx/html/index.html
COPY site /usr/share/nginx/html/site
COPY app /usr/share/nginx/html/app
COPY docs/home.jpg /usr/share/nginx/html/docs/home.jpg
EXPOSE 3000
CMD ["nginx", "-g", "daemon off;"]
