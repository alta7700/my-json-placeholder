// test-api-server.mjs
import express from "express";

const app = express();
app.use(express.json());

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

  const responseBody = req.body;

  const sendResponse = () => {
    res.status(httpStatus).json(responseBody);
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

    res.json(finalItems);
});

app.listen(3000, () => {
  console.log("Test API server is running at http://localhost:3000");
  console.log("POST  http://localhost:3000/test/echo");
  console.log("GET   http://localhost:3000/test/items");
});
