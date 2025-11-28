# Test API Server - Документация для тестировщика

## Запуск сервера

### Локальный запуск

```bash
# Установка зависимостей
npm install

# Запуск сервера
node test-api-server.mjs
# или
npm start
```

Сервер запускается на `http://localhost:3000`

### Запуск в Docker

#### Сборка образа

```bash
docker build -t test-api-server .
```

#### Запуск контейнера

```bash
# Базовый запуск
docker run -d -p 3000:3000 --name test-api test-api-server

# С перезапуском при падении
docker run -d -p 3000:3000 --restart unless-stopped --name test-api test-api-server

# С указанием хоста (для доступа извне)
docker run -d -p 0.0.0.0:3000:3000 --name test-api test-api-server
```

#### Управление контейнером

```bash
# Остановка
docker stop test-api

# Запуск
docker start test-api

# Перезапуск
docker restart test-api

# Просмотр логов
docker logs test-api

# Просмотр логов в реальном времени
docker logs -f test-api

# Удаление контейнера
docker rm test-api

# Удаление образа
docker rmi test-api-server
```

#### Docker Compose (опционально)

Создайте файл `docker-compose.yml`:

```yaml
version: '3.8'

services:
  api:
    build: .
    ports:
      - "3000:3000"
    restart: unless-stopped
    container_name: test-api
```

Запуск:

```bash
docker-compose up -d
docker-compose logs -f
docker-compose down
```

---

## Авторизация

API поддерживает три типа авторизации: Basic Auth, API Key и Bearer Token. Авторизация **опциональна** - если заголовки авторизации не переданы, запросы обрабатываются без проверки.

### Хардкоженные креденшалы

| Тип авторизации | Креденшалы |
|----------------|------------|
| **Basic Auth** | Username: `admin`, Password: `secret123` |
| **API Key** | `test-api-key-12345` |
| **Bearer Token** | `test-bearer-token-67890` |

### Использование авторизации

Для использования авторизации необходимо передать:
1. Заголовок с указанием типа авторизации: `X-use-basic`, `X-use-api-key` или `X-use-bearer`
2. Соответствующие креденшалы в заголовке `Authorization` или `X-API-Key`

**Важно:** Если передан заголовок `X-use-*`, но креденшалы неверные или отсутствуют, возвращается **401 Unauthorized**.

### Basic Auth

```bash
# Правильные креденшалы
curl -H "X-use-basic: true" \
  -u "admin:secret123" \
  https://placeholder.demo.tascan.ru/test/items

# Или с явным заголовком Authorization
curl -H "X-use-basic: true" \
  -H "Authorization: Basic YWRtaW46c2VjcmV0MTIz" \
  https://placeholder.demo.tascan.ru/test/items

# Неверные креденшалы (вернет 401)
curl -H "X-use-basic: true" \
  -u "wrong:password" \
  https://placeholder.demo.tascan.ru/test/items
```

### API Key

```bash
# Правильный API Key
curl -H "X-use-api-key: true" \
  -H "X-API-Key: test-api-key-12345" \
  https://placeholder.demo.tascan.ru/test/items

# Или через Authorization заголовок
curl -H "X-use-api-key: true" \
  -H "Authorization: ApiKey test-api-key-12345" \
  https://placeholder.demo.tascan.ru/test/items

# Неверный API Key (вернет 401)
curl -H "X-use-api-key: true" \
  -H "X-API-Key: wrong-key" \
  https://placeholder.demo.tascan.ru/test/items
```

### Bearer Token

```bash
# Правильный Bearer Token
curl -H "X-use-bearer: true" \
  -H "Authorization: Bearer test-bearer-token-67890" \
  https://placeholder.demo.tascan.ru/test/items

# Неверный Bearer Token (вернет 401)
curl -H "X-use-bearer: true" \
  -H "Authorization: Bearer wrong-token" \
  https://placeholder.demo.tascan.ru/test/items
```

### Без авторизации

Если заголовки `X-use-*` не переданы, запросы обрабатываются без проверки авторизации:

```bash
# Работает без авторизации
curl https://placeholder.demo.tascan.ru/test/items
```

---

## Структура данных

Сервер генерирует **5000 тестовых items** при старте. Каждый item содержит:
- `id` - числовой идентификатор (1-5000)
- `name` - название (например: "Item 1", "Product 2", "Alpha 3")
- `status` - статус: `"active"` или `"inactive"` (70% active, 30% inactive)
- `category` - категория: `"a"`, `"b"`, `"c"`, `"premium"`, `"discount"`
- `price` - цена (0-200, округлено до 2 знаков)
- `rating` - рейтинг (0-5, округлено до 2 знаков, чаще 3-5)
- `tags` - массив тегов (1-4 тега из списка: alpha, beta, gamma, cheap, expensive, featured, rare, limited, new, sale)

---

## POST /test/echo

Эндпоинт для эхо-тестирования: возвращает тело запроса обратно.

### Query параметры

| Параметр | Тип | Описание | По умолчанию |
|----------|-----|----------|--------------|
| `status` | число | HTTP статус код ответа | `200` |
| `delayMs` | число | Задержка ответа в миллисекундах | `0` |
| `format` | строка | Формат ответа: `json`, `xml`, `csv` | `json` |

### Request Body

Любой JSON объект - будет возвращен как есть.

### Формат ответа

Формат ответа можно указать через:
- Query параметр `format` (имеет приоритет): `?format=xml` или `?format=csv`
- Заголовок `Accept`: `Accept: application/xml` или `Accept: text/csv`

Поддерживаемые форматы:
- **JSON** (по умолчанию): `application/json`
- **XML**: `application/xml` или `text/xml`
- **CSV**: `text/csv` или `application/csv`

### Примеры

```bash
# Базовый запрос
curl -X POST https://placeholder.demo.tascan.ru/test/echo \
  -H "Content-Type: application/json" \
  -d '{"test": "data"}'

# С задержкой 2 секунды
curl -X POST "https://placeholder.demo.tascan.ru/test/echo?delayMs=2000" \
  -H "Content-Type: application/json" \
  -d '{"test": "data"}'

# С кастомным статусом
curl -X POST "https://placeholder.demo.tascan.ru/test/echo?status=404" \
  -H "Content-Type: application/json" \
  -d '{"error": "not found"}'

# В формате XML
curl -X POST "https://placeholder.demo.tascan.ru/test/echo?format=xml" \
  -H "Content-Type: application/json" \
  -d '{"test": "data", "value": 123}'

# В формате CSV
curl -X POST "https://placeholder.demo.tascan.ru/test/echo?format=csv" \
  -H "Content-Type: application/json" \
  -d '{"name": "test", "value": 123}'

# Через заголовок Accept
curl -X POST "https://placeholder.demo.tascan.ru/test/echo" \
  -H "Content-Type: application/json" \
  -H "Accept: application/xml" \
  -d '{"test": "data"}'
```

---

## GET /test/items

Эндпоинт для получения списка items с фильтрацией, сортировкой и пагинацией.

### Фильтры (Query параметры)

| Параметр | Тип | Описание | Пример |
|----------|-----|----------|--------|
| `status` | строка | Точное совпадение статуса | `status=active` |
| `category` | строка | Точное совпадение категории | `category=premium` |
| `id` | число | Точное совпадение id | `id=42` |
| `minId` | число | Минимальный id (включительно) | `minId=100` |
| `maxId` | число | Максимальный id (включительно) | `maxId=200` |
| `q` | строка | Поиск подстроки в `name` (регистронезависимо) | `q=item` |
| `nameStartsWith` | строка | `name` начинается с префикса (регистронезависимо) | `nameStartsWith=Product` |
| `tag` | строка | Элемент содержит указанный тег (регистронезависимо) | `tag=featured` |
| `minPrice` | число | Минимальная цена (включительно) | `minPrice=50` |
| `maxPrice` | число | Максимальная цена (включительно) | `maxPrice=100` |
| `minRating` | число | Минимальный рейтинг (включительно) | `minRating=4` |
| `maxRating` | число | Максимальный рейтинг (включительно) | `maxRating=5` |

**Примечание:** Все фильтры можно комбинировать. Фильтры применяются последовательно (AND логика).

### Управление формой ответа (Query параметры)

| Параметр | Тип | Описание | Пример |
|----------|-----|----------|--------|
| `sortBy` | строка | Поле для сортировки: `id`, `name`, `status`, `category`, `price`, `rating` | `sortBy=price` |
| `sortDir` | строка | Направление сортировки: `asc` или `desc` | `sortDir=desc` |
| `limit` | число | Ограничить количество элементов (должно быть > 0) | `limit=10` |
| `fields` | строка | Список полей через запятую (только указанные поля будут в ответе) | `fields=id,name,price` |
| `format` | строка | Формат ответа: `json`, `xml`, `csv` | `format=xml` |

**Примечания:**
- Если `sortBy` не указан или указано недопустимое поле - сортировка не применяется
- По умолчанию `sortDir=asc`
- Если `limit` не указан, 0, отрицательный или не число - лимит не применяется
- `fields` принимает список через запятую, пробелы обрезаются (например: `fields=id, name, price`)

### Управление полями через заголовки (Headers)

| Заголовок | Описание | Пример |
|-----------|----------|--------|
| `X-Include-Fields` | Вернуть только указанные поля (через запятую) | `X-Include-Fields: id,name,price` |
| `X-Exclude-Fields` | Вернуть все поля кроме указанных (через запятую) | `X-Exclude-Fields: tags,rating` |

**Примечания:**
- Заголовки работают только если не указан query параметр `fields` (который имеет приоритет)
- Если указан `X-Include-Fields`, то `X-Exclude-Fields` игнорируется
- Пробелы в списке полей обрезаются автоматически
- Если поле не существует в item, оно просто не включается/не исключается

### Формат ответа

Формат ответа можно указать через:
- Query параметр `format` (имеет приоритет): `?format=xml` или `?format=csv`
- Заголовок `Accept`: `Accept: application/xml` или `Accept: text/csv`

Поддерживаемые форматы:
- **JSON** (по умолчанию): `application/json` - стандартный JSON формат
- **XML**: `application/xml` или `text/xml` - XML формат с экранированием специальных символов
- **CSV**: `text/csv` или `application/csv` - CSV формат с заголовками, массивы объединяются через `;`

**Примечания:**
- Массивы в CSV объединяются через `; ` (например, теги: `alpha; beta; gamma`)
- В XML массивы оборачиваются в соответствующие теги
- Если формат не указан, используется JSON

### Примеры форматов ответа

**JSON (по умолчанию):**
```json
[
  {"id": 1, "name": "Item 1", "status": "active", "category": "a", "price": 15.50, "rating": 4.20, "tags": ["alpha", "beta"]},
  {"id": 2, "name": "Product 2", "status": "inactive", "category": "premium", "price": 150.00, "rating": 4.80, "tags": ["featured"]}
]
```

**XML:**
```xml
<?xml version="1.0" encoding="UTF-8"?>
<items>
  <item>
    <id>1</id>
    <name>Item 1</name>
    <status>active</status>
    <category>a</category>
    <price>15.5</price>
    <rating>4.2</rating>
    <tags>
      <item>alpha</item>
      <item>beta</item>
    </tags>
  </item>
  <item>
    <id>2</id>
    <name>Product 2</name>
    <status>inactive</status>
    <category>premium</category>
    <price>150</price>
    <rating>4.8</rating>
    <tags>
      <item>featured</item>
    </tags>
  </item>
</items>
```

**CSV:**
```csv
id,name,status,category,price,rating,tags
1,Item 1,active,a,15.5,4.2,alpha; beta
2,Product 2,inactive,premium,150,4.8,featured
```

### Примеры запросов

```bash
# Получить все items
curl https://placeholder.demo.tascan.ru/test/items

# Фильтр по статусу
curl "https://placeholder.demo.tascan.ru/test/items?status=active"

# Поиск по названию
curl "https://placeholder.demo.tascan.ru/test/items?q=Product"

# Фильтр по цене и рейтингу
curl "https://placeholder.demo.tascan.ru/test/items?minPrice=50&maxPrice=100&minRating=4"

# Сортировка по цене (по убыванию) и лимит
curl "https://placeholder.demo.tascan.ru/test/items?sortBy=price&sortDir=desc&limit=10"

# Выбор только определенных полей через query параметр
curl "https://placeholder.demo.tascan.ru/test/items?fields=id,name,price&limit=5"

# Выбор полей через заголовок (включить только указанные)
curl -H "X-Include-Fields: id,name,price" "https://placeholder.demo.tascan.ru/test/items?limit=5"

# Исключение полей через заголовок (вернуть все кроме указанных)
curl -H "X-Exclude-Fields: tags,rating" "https://placeholder.demo.tascan.ru/test/items?limit=5"

# Комбинированные фильтры
curl "https://placeholder.demo.tascan.ru/test/items?status=active&category=premium&minPrice=80&sortBy=rating&sortDir=desc&limit=20"

# Получить данные в формате XML
curl "https://placeholder.demo.tascan.ru/test/items?format=xml&limit=5"

# Получить данные в формате CSV
curl "https://placeholder.demo.tascan.ru/test/items?format=csv&limit=5"

# Формат через заголовок Accept
curl -H "Accept: application/xml" "https://placeholder.demo.tascan.ru/test/items?limit=5"

# Комбинация: CSV формат с фильтрацией полей
curl "https://placeholder.demo.tascan.ru/test/items?format=csv&fields=id,name,price&limit=10"
```

---

## Важные детали реализации

1. **Детерминированность данных:** При каждом перезапуске сервера генерируются одинаковые 5000 items (используется фиксированный seed для генератора случайных чисел).

2. **Регистронезависимость:** Фильтры `q`, `nameStartsWith` и `tag` работают без учета регистра.

3. **Обработка чисел:** Параметры, которые должны быть числами, преобразуются через `Number()`. Невалидные значения игнорируются или приводят к дефолтному поведению.

4. **Логика фильтров:** Все фильтры применяются последовательно (AND). Если фильтр не указан, он не применяется.

5. **Сортировка:** Применяется только если `sortBy` указан и является допустимым полем. Сортировка лексикографическая для строк и числовая для чисел.

6. **Лимит:** Применяется только если значение > 0 и является конечным числом.

7. **Поля:** 
   - Query параметр `fields` имеет приоритет над заголовками
   - Заголовок `X-Include-Fields` возвращает только указанные поля
   - Заголовок `X-Exclude-Fields` возвращает все поля кроме указанных
   - Если указаны оба заголовка, используется `X-Include-Fields`
   - Если поле не существует в item, оно просто не включается/не исключается

