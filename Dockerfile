FROM nginx:alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY app /usr/share/nginx/html/app
EXPOSE 3000
CMD ["nginx", "-g", "daemon off;"]
