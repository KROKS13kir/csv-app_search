#!/bin/bash

# Скрипт для запуска приложения одной командой

echo "🚀 Запуск CSV Search App..."

# Проверка наличия Docker
if ! command -v docker &> /dev/null; then
    echo "❌ Docker не установлен. Пожалуйста, установите Docker и попробуйте снова."
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose не установлен. Пожалуйста, установите Docker Compose и попробуйте снова."
    exit 1
fi

# Создание директории для данных если не существует
mkdir -p data

# Остановка существующих контейнеров
echo "🛑 Остановка существующих контейнеров..."
docker-compose down

# Сборка и запуск
echo "🔨 Сборка и запуск приложения..."
docker-compose up --build -d

# Ожидание запуска
echo "⏳ Ожидание запуска приложения..."
sleep 10

# Проверка статуса
if docker-compose ps | grep -q "Up"; then
    echo "✅ Приложение успешно запущено!"
    echo "🌐 Откройте браузер и перейдите по адресу: http://localhost:8000"
    echo "📊 API документация доступна по адресу: http://localhost:8000/docs"
    echo ""
    echo "Для остановки приложения выполните: docker-compose down"
    echo "Для просмотра логов выполните: docker-compose logs -f"
else
    echo "❌ Ошибка при запуске приложения"
    echo "Проверьте логи: docker-compose logs"
    exit 1
fi
