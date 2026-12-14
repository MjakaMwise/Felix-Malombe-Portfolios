# Stage 1: check content/site.json and generate the pages from it.
# If the content is invalid the build stops here and the running site is left untouched.
FROM node:22-alpine AS build
WORKDIR /src
COPY package.json build.js ./
COPY content/ content/
COPY Felix-Portfolio/ Felix-Portfolio/
RUN node build.js

# Stage 2: serve the site.
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/Felix-Portfolio/ /usr/share/nginx/html/
EXPOSE 80
