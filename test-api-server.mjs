// test-api-server.mjs
import express from "express";

const app = express();
app.use(express.json());

// ======= Авторизация =======

// Хардкоженные креденшалы
const AUTH_CREDENTIALS = {
  basic: {
    username: "admin",
    password: "secret123"
  },
  apiKey: "test-api-key-12345",
  bearer: "test-bearer-token-67890"
};

// Middleware для проверки авторизации
function authMiddleware(req, res, next) {
  const useBasic = req.header("X-use-basic");
  const useApiKey = req.header("X-use-api-key");
  const useBearer = req.header("X-use-bearer");

  // Если ни один заголовок не указан - пропускаем без проверки
  if (!useBasic && !useApiKey && !useBearer) {
    return next();
  }

  // Проверка Basic Auth
  if (useBasic) {
    const authHeader = req.header("Authorization");
    if (!authHeader || !authHeader.startsWith("Basic ")) {
      return res.status(401).json({ error: "Unauthorized: Basic auth required" });
    }

    const base64Credentials = authHeader.split(" ")[1];
    const credentials = Buffer.from(base64Credentials, "base64").toString("utf-8");
    const [username, password] = credentials.split(":");

    if (username !== AUTH_CREDENTIALS.basic.username || password !== AUTH_CREDENTIALS.basic.password) {
      return res.status(401).json({ error: "Unauthorized: Invalid Basic auth credentials" });
    }

    return next();
  }

  // Проверка API Key
  if (useApiKey) {
    let apiKey = req.header("X-API-Key");
    
    // Если не найден в X-API-Key, проверяем Authorization: ApiKey <key>
    if (!apiKey) {
      const authHeader = req.header("Authorization");
      if (authHeader && authHeader.match(/^ApiKey\s+/i)) {
        apiKey = authHeader.replace(/^ApiKey\s+/i, "").trim();
      }
    }
    
    if (!apiKey || apiKey !== AUTH_CREDENTIALS.apiKey) {
      return res.status(401).json({ error: "Unauthorized: Invalid API key" });
    }

    return next();
  }

  // Проверка Bearer Token
  if (useBearer) {
    const authHeader = req.header("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized: Bearer token required" });
    }

    const token = authHeader.split(" ")[1];
    if (token !== AUTH_CREDENTIALS.bearer) {
      return res.status(401).json({ error: "Unauthorized: Invalid Bearer token" });
    }

    return next();
  }

  next();
}

// Применяем middleware ко всем эндпоинтам
app.use(authMiddleware);

// ======= Генерация ITEMS (5000 штук) =======

// Детерминированный псевдо-рандом (чтобы при каждом рестарте данные были одинаковые)
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(123456789);

const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const STATUSES = ["active", "inactive"];
const CATEGORIES = ["a", "b", "c", "premium", "discount"];
const TAGS = [
  "alpha",
  "beta",
  "gamma",
  "cheap",
  "expensive",
  "featured",
  "rare",
  "limited",
  "new",
  "sale",
];

const NAME_PREFIXES = ["Item", "Product", "Alpha", "Bravo", "Charlie", "Delta", "Echo"];

// Генерируем 5000 объектов
const ITEMS = Array.from({ length: 5000 }).map((_, i) => {
  const id = i + 1;

  // name: смесь предсказуемых паттернов
  const r = rand();
  let name;
  if (r < 0.4) {
    name = `Item ${id}`;
  } else if (r < 0.8) {
    name = `Product ${id}`;
  } else {
    const prefix = pick(NAME_PREFIXES);
    name = `${prefix} ${id}`;
  }

  // статус с небольшим перевесом в active
  const status = rand() < 0.7 ? "active" : "inactive";

  // категория
  const category = pick(CATEGORIES);

  // цена 0–200, но с «островками»:
  // 0–20 — дешёвые, 20–80 — средние, 80–200 — дорогие
  let priceRangeRoll = rand();
  let price;
  if (priceRangeRoll < 0.4) {
    price = rand() * 20;
  } else if (priceRangeRoll < 0.85) {
    price = 20 + rand() * 60;
  } else {
    price = 80 + rand() * 120;
  }
  price = parseFloat(price.toFixed(2));

  // рейтинг 0–5, чаще 3–5
  let ratingRoll = rand();
  let rating;
  if (ratingRoll < 0.2) {
    rating = rand() * 3; // 0–3
  } else {
    rating = 3 + rand() * 2; // 3–5
  }
  rating = parseFloat(rating.toFixed(2));

  // 1–4 тегов, без дублей
  const tagCount = 1 + Math.floor(rand() * 4);
  const tagsSet = new Set();
  while (tagsSet.size < tagCount) {
    tagsSet.add(pick(TAGS));
  }

  return {
    id,
    name,
    status,
    category,
    price,
    rating,
    tags: Array.from(tagsSet),
  };
});

console.log("Generated ITEMS:", ITEMS.length);

// ======= Утилиты для форматирования ответа =======

// Экранирование XML
function escapeXml(unsafe) {
  return String(unsafe)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// Преобразование объекта в XML
function toXml(obj, rootName = "root") {
  if (Array.isArray(obj)) {
    return obj.map((item) => {
      if (typeof item === "object" && item !== null) {
        return `<${rootName}>${toXml(item, rootName)}</${rootName}>`;
      }
      return `<${rootName}>${escapeXml(item)}</${rootName}>`;
    }).join("");
  }
  
  if (obj === null || obj === undefined) {
    return "";
  }
  
  if (typeof obj === "object") {
    let xml = "";
    for (const [key, value] of Object.entries(obj)) {
      const safeKey = key.replace(/[^a-zA-Z0-9_]/g, "_");
      if (Array.isArray(value)) {
        xml += `<${safeKey}>${value.map((item) => {
          if (typeof item === "object" && item !== null) {
            return `<item>${toXml(item, "item")}</item>`;
          }
          return `<item>${escapeXml(item)}</item>`;
        }).join("")}</${safeKey}>`;
      } else if (typeof value === "object" && value !== null) {
        xml += `<${safeKey}>${toXml(value, safeKey)}</${safeKey}>`;
      } else {
        xml += `<${safeKey}>${escapeXml(value)}</${safeKey}>`;
      }
    }
    return xml;
  }
  
  return escapeXml(obj);
}

// Преобразование массива объектов в CSV
function toCsv(data) {
  if (!Array.isArray(data) || data.length === 0) {
    return "";
  }
  
  // Получаем все уникальные ключи из всех объектов
  const allKeys = new Set();
  data.forEach((item) => {
    Object.keys(item).forEach((key) => allKeys.add(key));
  });
  const headers = Array.from(allKeys);
  
  // Экранирование значения для CSV
  const escapeCsvValue = (value) => {
    if (value === null || value === undefined) {
      return "";
    }
    const str = String(value);
    // Если содержит запятую, кавычки или перенос строки - оборачиваем в кавычки
    if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  
  // Заголовки
  const headerRow = headers.map(escapeCsvValue).join(",");
  
  // Строки данных
  const rows = data.map((item) => {
    return headers.map((key) => {
      const value = item[key];
      if (Array.isArray(value)) {
        return escapeCsvValue(value.join("; "));
      }
      return escapeCsvValue(value);
    }).join(",");
  });
  
  return [headerRow, ...rows].join("\n");
}

// Определение формата ответа
function getResponseFormat(req) {
  // Приоритет: query параметр format > заголовок Accept
  const formatParam = req.query.format?.toLowerCase();
  if (formatParam && ["json", "xml", "csv"].includes(formatParam)) {
    return formatParam;
  }
  
  const acceptHeader = req.header("Accept") || "";
  if (acceptHeader.includes("application/xml") || acceptHeader.includes("text/xml")) {
    return "xml";
  }
  if (acceptHeader.includes("text/csv") || acceptHeader.includes("application/csv")) {
    return "csv";
  }
  if (acceptHeader.includes("application/json")) {
    return "json";
  }
  
  // По умолчанию JSON
  return "json";
}

// Отправка ответа в нужном формате
function sendFormattedResponse(res, data, format) {
  switch (format) {
    case "xml":
      res.type("application/xml");
      if (Array.isArray(data)) {
        const itemsXml = toXml(data, "item");
        res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<items>${itemsXml}</items>`);
      } else {
        res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<root>${toXml(data, "root")}</root>`);
      }
      break;
    case "csv":
      res.type("text/csv");
      if (Array.isArray(data)) {
        res.send(toCsv(data));
      } else {
        // Для одного объекта создаем массив из одного элемента
        res.send(toCsv([data]));
      }
      break;
    case "json":
    default:
      res.json(data);
      break;
  }
}

// ======= POST /test/echo =======
/*
  Опции через query:
  - status=<code>         — HTTP статус (по умолчанию 200)
  - delayMs=<number>      — задержка ответа в миллисекундах
  - wrap=1                — завернуть body в { data: <body> }
  - reflectQuery=1        — добавить в ответ query
  - reflectHeaders=1      — добавить в ответ часть заголовков
  - addTimestamp=1        — добавить серверный timestamp
*/
app.post("/test/echo", (req, res) => {
  const {
    status,
    delayMs,
  } = req.query;

  const httpStatus = Number(status) || 200;
  const delay = Number(delayMs) || 0;
  const format = getResponseFormat(req);

  const responseBody = req.body;

  const sendResponse = () => {
    res.status(httpStatus);
    sendFormattedResponse(res, responseBody, format);
  };

  if (delay > 0) {
    setTimeout(sendResponse, delay);
  } else {
    sendResponse();
  }
});

// ======= GET /test/items =======
app.get("/test/items", (req, res) => {
    const {
      status,
      category,
      q,
      nameStartsWith,
      id,
      minId,
      maxId,
      tag,
      minPrice,
      maxPrice,
      minRating,
      maxRating,
      sortBy,
      sortDir,
      limit,
      fields,
    } = req.query;

    let result = ITEMS.slice();

    // Фильтры
    if (status) {
      result = result.filter((item) => item.status === status);
    }

    if (category) {
      result = result.filter((item) => item.category === category);
    }

    if (id) {
      const idNum = Number(id);
      result = result.filter((item) => item.id === idNum);
    }

    if (minId) {
      const minIdNum = Number(minId);
      result = result.filter((item) => item.id >= minIdNum);
    }

    if (maxId) {
      const maxIdNum = Number(maxId);
      result = result.filter((item) => item.id <= maxIdNum);
    }

    if (q) {
      const qLower = String(q).toLowerCase();
      result = result.filter((item) =>
        item.name.toLowerCase().includes(qLower)
      );
    }

    if (nameStartsWith) {
      const p = String(nameStartsWith).toLowerCase();
      result = result.filter((item) =>
        item.name.toLowerCase().startsWith(p)
      );
    }

    if (tag) {
      const tagLower = String(tag).toLowerCase();
      result = result.filter((item) =>
        item.tags?.some((t) => t.toLowerCase() === tagLower)
      );
    }

    if (minPrice) {
      const v = Number(minPrice);
      result = result.filter((item) => item.price >= v);
    }

    if (maxPrice) {
      const v = Number(maxPrice);
      result = result.filter((item) => item.price <= v);
    }

    if (minRating) {
      const v = Number(minRating);
      result = result.filter((item) => item.rating >= v);
    }

    if (maxRating) {
      const v = Number(maxRating);
      result = result.filter((item) => item.rating <= v);
    }

    // Сортировка
    const allowedSortFields = [
      "id",
      "name",
      "status",
      "category",
      "price",
      "rating",
    ];

    if (sortBy && allowedSortFields.includes(sortBy)) {
      const dir = sortDir === "desc" ? -1 : 1;
      result.sort((a, b) => {
        const av = a[sortBy];
        const bv = b[sortBy];

        if (av === bv) return 0;
        if (av > bv) return dir;
        return -dir;
      });
    }

    // Лимит
    let limitedResult = result;
    if (limit) {
      const lim = Math.max(0, Number(limit));
      if (Number.isFinite(lim) && lim > 0) {
        limitedResult = result.slice(0, lim);
      }
    }

    // Выбор полей
    let finalItems = limitedResult;
    
    // Сначала проверяем query параметр fields (имеет приоритет)
    let fieldsToInclude = null;
    let fieldsToExclude = null;
    
    if (fields) {
      const fieldList = String(fields)
        .split(",")
        .map((f) => f.trim())
        .filter(Boolean);
      if (fieldList.length > 0) {
        fieldsToInclude = fieldList;
      }
    } else {
      // Если fields не указан в query, проверяем заголовки
      const includeHeader = req.header("X-Include-Fields");
      const excludeHeader = req.header("X-Exclude-Fields");
      
      if (includeHeader) {
        const fieldList = String(includeHeader)
          .split(",")
          .map((f) => f.trim())
          .filter(Boolean);
        if (fieldList.length > 0) {
          fieldsToInclude = fieldList;
        }
      }
      
      if (excludeHeader) {
        const fieldList = String(excludeHeader)
          .split(",")
          .map((f) => f.trim())
          .filter(Boolean);
        if (fieldList.length > 0) {
          fieldsToExclude = fieldList;
        }
      }
    }
    
    // Применяем фильтрацию полей
    if (fieldsToInclude) {
      finalItems = limitedResult.map((item) => {
        const picked = {};
        for (const f of fieldsToInclude) {
          if (f in item) {
            picked[f] = item[f];
          }
        }
        return picked;
      });
    } else if (fieldsToExclude) {
      finalItems = limitedResult.map((item) => {
        const picked = {};
        for (const key in item) {
          if (!fieldsToExclude.includes(key)) {
            picked[key] = item[key];
          }
        }
        return picked;
      });
    }

    const format = getResponseFormat(req);
    sendFormattedResponse(res, finalItems, format);
});

app.listen(3000, () => {
  console.log("Test API server is running at http://localhost:3000");
  console.log("POST  http://localhost:3000/test/echo");
  console.log("GET   http://localhost:3000/test/items");
});
