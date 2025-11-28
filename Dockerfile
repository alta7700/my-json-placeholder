# Используем официальный Node.js образ
FROM node:22-alpine

# Устанавливаем рабочую директорию
WORKDIR /app

# Копируем package.json и package-lock.json (если есть)
COPY package*.json ./

# Устанавливаем зависимости
RUN npm ci

# Копируем остальные файлы приложения
COPY test-api-server.mjs ./

# Открываем порт 3000
EXPOSE 3000

# Запускаем приложение
CMD ["node", "test-api-server.mjs"]

