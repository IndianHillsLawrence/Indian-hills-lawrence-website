# Use nginx as the base image to serve static HTML
FROM nginx:alpine

# Copy website files to nginx document root
COPY . /usr/share/nginx/html/

# Expose port 3000 (Heroku will map this)
EXPOSE 3000

# Start nginx
CMD ["sh", "-c", "nginx -g 'daemon off;' -c /etc/nginx/nginx.conf"]
