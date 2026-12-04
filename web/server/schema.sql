-- The мясо · SQLite, схема v5. Та же модель для PostgreSQL: db/horn.sql
-- Правила: третья нормальная форма; суррогатный ключ и естественный UNIQUE;
-- каждый внешний ключ с явным действием и индексом; домен — через CHECK;
-- журнал аудита и платежи только добавляются; остаток и сумма заказа —
-- контролируемая избыточность, их меняет только триггер.
PRAGMA foreign_keys = ON;

CREATE TABLE schema_meta (
    version INTEGER PRIMARY KEY
);

-- ---------- Пользователи, роли, права ----------

CREATE TABLE roles (
    id   INTEGER PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL
);

CREATE TABLE permissions (
    id   INTEGER PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL
);

CREATE TABLE role_permissions (
    role_id       INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    login         TEXT NOT NULL UNIQUE CHECK (length(login) BETWEEN 3 AND 32),
    password_hash TEXT NOT NULL,
    role_id       INTEGER NOT NULL REFERENCES roles(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    full_name     TEXT NOT NULL,
    phone         TEXT,
    phone_hash    TEXT UNIQUE,
    is_active     INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at    TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE sessions (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    expires_at TEXT NOT NULL
);

CREATE TABLE employees (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id  INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE ON UPDATE RESTRICT,
    hired_at TEXT NOT NULL DEFAULT (date('now','localtime'))
);

CREATE TABLE clients (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE ON UPDATE RESTRICT,
    preferences TEXT CHECK (length(preferences) <= 200),
    created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE crypto_policies (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    algorithm   TEXT NOT NULL CHECK (algorithm IN ('aes-256-gcm', 'aes-128-gcm', 'chacha20-poly1305', 'aes-256-cbc-hmac')),
    key_version INTEGER NOT NULL CHECK (key_version > 0),
    is_active   INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)),
    fields_done INTEGER NOT NULL DEFAULT 0,
    changed_by  INTEGER REFERENCES users(id) ON DELETE SET NULL ON UPDATE RESTRICT,
    changed_at  TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE UNIQUE INDEX ux_crypto_one_active ON crypto_policies (is_active) WHERE is_active = 1;

-- Кто выполняет текущую операцию: приложение пишет сюда пользователя перед изменением, триггеры аудита читают.
CREATE TABLE audit_context (
    id      INTEGER PRIMARY KEY CHECK (id = 1),
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL ON UPDATE RESTRICT
);

CREATE TABLE audit_log (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER REFERENCES users(id),
    action     TEXT NOT NULL,
    entity     TEXT NOT NULL,
    entity_id  INTEGER,
    old_value  TEXT,
    new_value  TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

-- Параметры ресторана. Часы хранятся как HH:MM:SS, чтобы их читали триггеры.
CREATE TABLE settings (
    key   TEXT PRIMARY KEY CHECK (length(key) BETWEEN 1 AND 40),
    value TEXT NOT NULL CHECK (length(value) BETWEEN 1 AND 200)
);

-- ---------- Зал и бронирование ----------

CREATE TABLE dining_tables (
    id     INTEGER PRIMARY KEY AUTOINCREMENT,
    number INTEGER NOT NULL UNIQUE CHECK (number > 0),
    zone   TEXT NOT NULL DEFAULT 'зал' CHECK (zone IN ('зал', 'веранда')),
    seats  INTEGER NOT NULL CHECK (seats BETWEEN 1 AND 12)
);

CREATE TABLE reservations (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id  INTEGER NOT NULL REFERENCES clients(id),
    table_id   INTEGER NOT NULL REFERENCES dining_tables(id),
    starts_at  TEXT NOT NULL,
    ends_at    TEXT NOT NULL,
    guests     INTEGER NOT NULL CHECK (guests BETWEEN 1 AND 12),
    status     TEXT NOT NULL DEFAULT 'подтверждена'
               CHECK (status IN ('подтверждена', 'гость прибыл', 'завершена', 'отменена')),
    comment    TEXT CHECK (length(comment) <= 200),
    created_by INTEGER REFERENCES users(id),
    created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    CHECK (ends_at > starts_at)
);

-- ---------- Меню и склад ----------

CREATE TABLE categories (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    sort INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE dishes (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    code         TEXT NOT NULL UNIQUE,
    category_id  INTEGER NOT NULL REFERENCES categories(id),
    name         TEXT NOT NULL,
    price        NUMERIC(10,2) NOT NULL CHECK (price > 0),
    cook_minutes INTEGER NOT NULL CHECK (cook_minutes BETWEEN 1 AND 120),
    weight       TEXT,
    description  TEXT,
    image_url    TEXT,
    is_available INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0, 1))
);

CREATE TABLE ingredients (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    code        TEXT NOT NULL UNIQUE,
    name        TEXT NOT NULL UNIQUE,
    unit        TEXT NOT NULL CHECK (unit IN ('кг', 'шт', 'л')),
    qty         NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (qty >= 0),
    reserved    NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (reserved >= 0),
    min_qty     NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (min_qty >= 0),
    shelf_days  INTEGER NOT NULL DEFAULT 5 CHECK (shelf_days > 0),
    supplier_id INTEGER REFERENCES suppliers(id),
    CHECK (reserved <= qty + 0.0005)
);

CREATE TABLE recipe_items (
    dish_id       INTEGER NOT NULL REFERENCES dishes(id) ON DELETE CASCADE,
    ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),
    qty           NUMERIC(12,3) NOT NULL CHECK (qty > 0),
    PRIMARY KEY (dish_id, ingredient_id)
);

-- ---------- Заказы, кухня, оплата ----------

CREATE TABLE orders (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    channel        TEXT NOT NULL CHECK (channel IN ('зал', 'самовывоз', 'предзаказ')),
    table_id       INTEGER REFERENCES dining_tables(id),
    waiter_id      INTEGER REFERENCES employees(id),
    client_id      INTEGER REFERENCES clients(id),
    reservation_id INTEGER REFERENCES reservations(id),
    guests         INTEGER NOT NULL DEFAULT 1 CHECK (guests BETWEEN 1 AND 12),
    guest_name     TEXT,
    note           TEXT CHECK (length(note) <= 200),
    ready_at       TEXT,
    status         TEXT NOT NULL DEFAULT 'принят'
                   CHECK (status IN ('принят', 'готовится', 'готов', 'подан', 'закрыт', 'отменён')),
    total          NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
    created_at     TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    closed_at      TEXT,
    CHECK (
        (channel = 'зал' AND table_id IS NOT NULL)
        OR (channel = 'самовывоз' AND table_id IS NULL AND ready_at IS NOT NULL)
        OR (channel = 'предзаказ' AND reservation_id IS NOT NULL AND ready_at IS NOT NULL)
    )
);

CREATE UNIQUE INDEX ux_orders_one_preorder ON orders (reservation_id) WHERE channel = 'предзаказ';

CREATE TABLE order_items (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id     INTEGER NOT NULL REFERENCES orders(id),
    dish_id      INTEGER NOT NULL REFERENCES dishes(id),
    qty          INTEGER NOT NULL CHECK (qty BETWEEN 1 AND 50),
    price        NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (price >= 0),
    comment      TEXT CHECK (length(comment) <= 200),
    cook_status  TEXT NOT NULL DEFAULT 'очередь' CHECK (cook_status IN ('очередь', 'готовится', 'готов')),
    cook_minutes INTEGER NOT NULL DEFAULT 0,
    started_at   TEXT,
    done_at      TEXT
);

CREATE TABLE payments (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id   INTEGER NOT NULL REFERENCES orders(id),
    kind       TEXT NOT NULL DEFAULT 'оплата' CHECK (kind IN ('оплата', 'возврат')),
    method     TEXT NOT NULL CHECK (method IN ('карта', 'наличные', 'СБП')),
    amount     NUMERIC(10,2) NOT NULL CHECK (amount > 0),
    refund_of  INTEGER REFERENCES payments(id),
    reason     TEXT CHECK (length(reason) <= 200),
    user_id    INTEGER REFERENCES users(id),
    created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    CHECK ((kind = 'оплата' AND refund_of IS NULL) OR (kind = 'возврат' AND refund_of IS NOT NULL AND reason IS NOT NULL))
);

CREATE UNIQUE INDEX ux_payments_one_pay ON payments (order_id) WHERE kind = 'оплата';

CREATE TABLE claims (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id    INTEGER NOT NULL REFERENCES orders(id),
    author_id   INTEGER NOT NULL REFERENCES users(id),
    rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    text        TEXT NOT NULL CHECK (length(text) BETWEEN 3 AND 500),
    status      TEXT NOT NULL DEFAULT 'новая' CHECK (status IN ('новая', 'решена', 'отклонена')),
    resolution  TEXT,
    resolved_by INTEGER REFERENCES users(id),
    created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    resolved_at TEXT,
    CHECK (status = 'новая' OR (resolution IS NOT NULL AND resolved_by IS NOT NULL))
);

-- ---------- Закупки и склад ----------

CREATE TABLE suppliers (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    name  TEXT NOT NULL UNIQUE,
    inn   TEXT NOT NULL UNIQUE CHECK (length(inn) IN (10, 12)),
    phone TEXT,
    terms TEXT
);

CREATE TABLE supply_requests (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
    status      TEXT NOT NULL DEFAULT 'ждёт' CHECK (status IN ('ждёт', 'согласована', 'отклонена', 'принята')),
    created_by  INTEGER REFERENCES users(id),
    decided_by  INTEGER REFERENCES users(id),
    created_at  TEXT NOT NULL DEFAULT (datetime('now','localtime')),
    decided_at  TEXT
);

CREATE TABLE supply_request_items (
    request_id    INTEGER NOT NULL REFERENCES supply_requests(id) ON DELETE CASCADE,
    ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),
    qty           NUMERIC(12,3) NOT NULL CHECK (qty > 0),
    unit_price    NUMERIC(10,2) NOT NULL CHECK (unit_price > 0),
    PRIMARY KEY (request_id, ingredient_id)
);

-- Партия: что, от кого, сколько, по какой цене и до какого срока
CREATE TABLE supplies (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    request_id    INTEGER REFERENCES supply_requests(id),
    supplier_id   INTEGER NOT NULL REFERENCES suppliers(id),
    ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),
    qty           NUMERIC(12,3) NOT NULL CHECK (qty > 0),
    unit_price    NUMERIC(10,2) NOT NULL CHECK (unit_price > 0),
    expires_at    TEXT NOT NULL,
    received_by   INTEGER REFERENCES users(id),
    received_at   TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE TABLE stock_moves (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    ingredient_id INTEGER NOT NULL REFERENCES ingredients(id),
    kind          TEXT NOT NULL CHECK (kind IN ('приход', 'резерв', 'снятие резерва', 'списание', 'порча')),
    qty           NUMERIC(12,3) NOT NULL CHECK (qty > 0),
    order_item_id INTEGER REFERENCES order_items(id),
    supply_id     INTEGER REFERENCES supplies(id),
    user_id       INTEGER REFERENCES users(id),
    note          TEXT,
    created_at    TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

-- ---------- Индексы по внешним ключам и частым фильтрам ----------

CREATE INDEX ix_sessions_user ON sessions (user_id);
CREATE INDEX ix_reservations_table_time ON reservations (table_id, starts_at);
CREATE INDEX ix_reservations_client ON reservations (client_id);
CREATE INDEX ix_orders_status ON orders (status);
CREATE INDEX ix_orders_client ON orders (client_id);
CREATE INDEX ix_orders_created ON orders (created_at);
CREATE INDEX ix_order_items_order ON order_items (order_id);
CREATE INDEX ix_payments_order ON payments (order_id);
CREATE INDEX ix_claims_order ON claims (order_id);
CREATE INDEX ix_stock_moves_ingredient ON stock_moves (ingredient_id);
CREATE INDEX ix_supplies_ingredient ON supplies (ingredient_id);
CREATE INDEX ix_audit_created ON audit_log (created_at);

-- ---------- Представления ----------

CREATE VIEW v_one_to_one AS
SELECT
    u.id AS user_id,
    u.login,
    r.code AS role_code,
    r.name AS role_name,
    e.id AS employee_id,
    c.id AS client_id,
    CASE
        WHEN r.code = 'client' AND c.id IS NOT NULL AND e.id IS NULL THEN 'ok'
        WHEN r.code <> 'client' AND e.id IS NOT NULL AND c.id IS NULL THEN 'ok'
        ELSE 'broken'
    END AS pair_ok
FROM users u
JOIN roles r ON r.id = u.role_id
LEFT JOIN employees e ON e.user_id = u.id
LEFT JOIN clients c ON c.user_id = u.id;

CREATE VIEW v_rbac AS
SELECT r.code AS role, r.name AS role_name, p.code AS permission, p.name AS permission_name
FROM role_permissions rp
JOIN roles r ON r.id = rp.role_id
JOIN permissions p ON p.id = rp.permission_id;

CREATE VIEW v_stock AS
SELECT id, code, name, unit, qty, reserved, ROUND(qty - reserved, 3) AS free, min_qty,
       CASE WHEN qty - reserved < min_qty THEN 1 ELSE 0 END AS is_low
FROM ingredients;

CREATE VIEW v_expiring AS
SELECT s.id AS supply_id, i.name AS ingredient, s.qty, i.unit, s.expires_at, sp.name AS supplier
FROM supplies s
JOIN ingredients i ON i.id = s.ingredient_id
JOIN suppliers sp ON sp.id = s.supplier_id
WHERE s.expires_at <= date('now','localtime','+2 days');

CREATE VIEW v_kitchen_queue AS
SELECT oi.id AS item_id, o.id AS order_id, o.channel, t.number AS table_no, d.name AS dish, oi.qty,
       oi.comment, oi.cook_status, oi.cook_minutes, COALESCE(o.ready_at, o.created_at) AS due_at
FROM order_items oi
JOIN orders o ON o.id = oi.order_id
JOIN dishes d ON d.id = oi.dish_id
LEFT JOIN dining_tables t ON t.id = o.table_id
WHERE oi.cook_status <> 'готов' AND o.status NOT IN ('закрыт', 'отменён');

CREATE VIEW v_order_balance AS
SELECT o.id AS order_id, o.total,
       COALESCE(SUM(CASE WHEN p.kind = 'оплата' THEN p.amount END), 0) AS paid,
       COALESCE(SUM(CASE WHEN p.kind = 'возврат' THEN p.amount END), 0) AS refunded
FROM orders o
LEFT JOIN payments p ON p.order_id = o.id
GROUP BY o.id;

CREATE VIEW v_revenue_daily AS
SELECT date(created_at) AS day,
       SUM(CASE WHEN kind = 'оплата' THEN 1 ELSE 0 END) AS orders,
       SUM(CASE WHEN kind = 'оплата' THEN amount ELSE 0 END) AS revenue,
       SUM(CASE WHEN kind = 'возврат' THEN amount ELSE 0 END) AS refunds,
       ROUND(SUM(CASE WHEN kind = 'оплата' THEN amount ELSE 0 END)
             / MAX(SUM(CASE WHEN kind = 'оплата' THEN 1 ELSE 0 END), 1)) AS avg_check
FROM payments
GROUP BY date(created_at);

CREATE VIEW v_top_dishes AS
SELECT d.name AS dish, c.name AS category, SUM(oi.qty) AS sold, SUM(oi.qty * oi.price) AS revenue
FROM order_items oi
JOIN orders o ON o.id = oi.order_id AND o.status = 'закрыт'
JOIN dishes d ON d.id = oi.dish_id
JOIN categories c ON c.id = d.category_id
GROUP BY d.id;

-- ---------- Триггеры: учётные записи ----------

CREATE TRIGGER tg_users_1to1 AFTER INSERT ON users
BEGIN
    INSERT INTO employees (user_id)
    SELECT NEW.id FROM roles WHERE id = NEW.role_id AND code <> 'client';
    INSERT INTO clients (user_id)
    SELECT NEW.id FROM roles WHERE id = NEW.role_id AND code = 'client';
END;

CREATE TRIGGER tg_users_role_kind BEFORE UPDATE OF role_id ON users
WHEN (SELECT code FROM roles WHERE id = OLD.role_id) = 'client'
  OR (SELECT code FROM roles WHERE id = NEW.role_id) = 'client'
BEGIN
    SELECT CASE WHEN OLD.role_id <> NEW.role_id
        THEN RAISE(ABORT, 'нельзя переводить клиента в сотрудники и обратно: нарушится 1:1') END;
END;

CREATE TRIGGER tg_emp_not_client BEFORE INSERT ON employees
BEGIN
    SELECT CASE
        WHEN (SELECT r.code FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = NEW.user_id) = 'client'
        THEN RAISE(ABORT, 'клиент не может быть сотрудником')
    END;
END;

CREATE TRIGGER tg_cli_only_client BEFORE INSERT ON clients
BEGIN
    SELECT CASE
        WHEN (SELECT r.code FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = NEW.user_id) <> 'client'
        THEN RAISE(ABORT, 'сотрудник не может быть клиентом')
    END;
END;

CREATE TRIGGER tg_crypto_history_ro BEFORE UPDATE OF algorithm, key_version, changed_by, changed_at ON crypto_policies
BEGIN
    SELECT RAISE(ABORT, 'история политик шифрования неизменяема');
END;

CREATE TRIGGER tg_crypto_history_nodel BEFORE DELETE ON crypto_policies
BEGIN
    SELECT RAISE(ABORT, 'история политик шифрования неизменяема');
END;

CREATE TRIGGER tg_audit_nodel BEFORE DELETE ON audit_log
BEGIN
    SELECT RAISE(ABORT, 'журнал аудита нельзя удалять');
END;

CREATE TRIGGER tg_audit_noupd BEFORE UPDATE ON audit_log
BEGIN
    SELECT RAISE(ABORT, 'журнал аудита нельзя изменять');
END;

-- ---------- Триггеры: бронирование ----------

CREATE TRIGGER tg_reservation_check BEFORE INSERT ON reservations
BEGIN
    SELECT CASE
        WHEN NEW.guests > (SELECT seats FROM dining_tables WHERE id = NEW.table_id)
        THEN RAISE(ABORT, 'гостей больше, чем мест за столом')
        WHEN time(NEW.starts_at) < (SELECT value FROM settings WHERE key = 'open_time')
          OR time(NEW.starts_at) > (SELECT value FROM settings WHERE key = 'booking_until')
        THEN RAISE(ABORT, 'бронь вне часов, заданных в параметрах ресторана')
        WHEN EXISTS (
            SELECT 1 FROM reservations r
            WHERE r.table_id = NEW.table_id
              AND r.status IN ('подтверждена', 'гость прибыл')
              AND NEW.starts_at < r.ends_at AND NEW.ends_at > r.starts_at
        )
        THEN RAISE(ABORT, 'стол уже забронирован на это время')
    END;
END;

CREATE TRIGGER tg_reservation_flow BEFORE UPDATE OF status ON reservations
WHEN NOT (
    (OLD.status = 'подтверждена' AND NEW.status IN ('гость прибыл', 'отменена'))
    OR (OLD.status = 'гость прибыл' AND NEW.status = 'завершена')
    OR OLD.status = NEW.status
)
BEGIN
    SELECT RAISE(ABORT, 'недопустимая смена статуса брони');
END;

-- ---------- Триггеры: заказы ----------

CREATE TRIGGER tg_orders_check BEFORE INSERT ON orders
BEGIN
    SELECT CASE
        WHEN NEW.table_id IS NOT NULL AND NEW.guests > (SELECT seats FROM dining_tables WHERE id = NEW.table_id)
        THEN RAISE(ABORT, 'гостей больше, чем мест за столом')
        WHEN NEW.channel = 'самовывоз' AND (
            time(NEW.ready_at) < (SELECT value FROM settings WHERE key = 'open_time')
            OR time(NEW.ready_at) > (SELECT value FROM settings WHERE key = 'close_time')
        )
        THEN RAISE(ABORT, 'самовывоз только в часы работы ресторана')
        WHEN NEW.channel = 'предзаказ'
             AND (SELECT starts_at FROM reservations WHERE id = NEW.reservation_id)
                 < datetime('now','localtime', (SELECT '+' || value || ' hours' FROM settings WHERE key = 'preorder_hours'))
        THEN RAISE(ABORT, 'предзаказ оформляется слишком близко к визиту')
        WHEN NEW.channel = 'предзаказ'
             AND (SELECT status FROM reservations WHERE id = NEW.reservation_id) <> 'подтверждена'
        THEN RAISE(ABORT, 'предзаказ возможен только к подтверждённой брони')
    END;
END;

CREATE TRIGGER tg_orders_flow BEFORE UPDATE ON orders
BEGIN
    SELECT CASE
        WHEN OLD.status IN ('закрыт', 'отменён') AND (
            NEW.status IS NOT OLD.status OR NEW.total IS NOT OLD.total OR NEW.table_id IS NOT OLD.table_id
            OR NEW.client_id IS NOT OLD.client_id OR NEW.guests IS NOT OLD.guests OR NEW.channel IS NOT OLD.channel
        )
        THEN RAISE(ABORT, 'закрытый заказ меняется только корректирующей операцией (возврат)')
        WHEN NEW.status = 'подан' AND OLD.status NOT IN ('готов', 'подан')
        THEN RAISE(ABORT, 'подать можно только готовый заказ')
        WHEN NEW.status = 'закрыт' AND OLD.status NOT IN ('подан', 'закрыт')
        THEN RAISE(ABORT, 'закрыть можно только поданный или выданный заказ')
    END;
END;

CREATE TRIGGER tg_orders_close AFTER UPDATE OF status ON orders
WHEN NEW.status = 'закрыт' AND NEW.reservation_id IS NOT NULL
BEGIN
    UPDATE reservations SET status = 'завершена'
     WHERE id = NEW.reservation_id AND status = 'гость прибыл';
END;

CREATE TRIGGER tg_orders_cancel AFTER UPDATE OF status ON orders
WHEN NEW.status = 'отменён' AND OLD.status <> 'отменён'
BEGIN
    INSERT INTO stock_moves (ingredient_id, kind, qty, order_item_id, user_id, note)
    SELECT r.ingredient_id, 'снятие резерва', r.qty * oi.qty, oi.id,
           (SELECT user_id FROM audit_context WHERE id = 1), 'отмена заказа ' || NEW.id
    FROM order_items oi
    JOIN recipe_items r ON r.dish_id = oi.dish_id
    WHERE oi.order_id = NEW.id AND oi.cook_status <> 'готов';
END;

-- ---------- Триггеры: позиции заказа и кухня ----------

CREATE TRIGGER tg_item_guard BEFORE INSERT ON order_items
BEGIN
    SELECT CASE
        WHEN (SELECT status FROM orders WHERE id = NEW.order_id) IN ('закрыт', 'отменён')
        THEN RAISE(ABORT, 'заказ закрыт: изменить можно только корректирующей операцией')
        WHEN (SELECT is_available FROM dishes WHERE id = NEW.dish_id) = 0
        THEN RAISE(ABORT, 'блюдо сейчас недоступно')
        WHEN EXISTS (
            SELECT 1 FROM recipe_items r JOIN ingredients i ON i.id = r.ingredient_id
            WHERE r.dish_id = NEW.dish_id AND i.qty - i.reserved < r.qty * NEW.qty - 0.0005
        )
        THEN RAISE(ABORT, 'недостаточно ингредиентов на складе')
    END;
END;

CREATE TRIGGER tg_item_nodel BEFORE DELETE ON order_items
BEGIN
    SELECT RAISE(ABORT, 'позиции заказа не удаляются: отмените заказ');
END;

CREATE TRIGGER tg_item_lock BEFORE UPDATE OF qty, price, dish_id, order_id ON order_items
WHEN OLD.price > 0
BEGIN
    SELECT RAISE(ABORT, 'позиция заказа зафиксирована: цена и количество не меняются');
END;

CREATE TRIGGER tg_item_price AFTER INSERT ON order_items
BEGIN
    UPDATE order_items
       SET price = (SELECT price FROM dishes WHERE id = NEW.dish_id),
           cook_minutes = (SELECT cook_minutes FROM dishes WHERE id = NEW.dish_id)
     WHERE id = NEW.id;
END;

CREATE TRIGGER tg_item_reserve AFTER INSERT ON order_items
BEGIN
    INSERT INTO stock_moves (ingredient_id, kind, qty, order_item_id, user_id, note)
    SELECT r.ingredient_id, 'резерв', r.qty * NEW.qty, NEW.id,
           (SELECT user_id FROM audit_context WHERE id = 1), 'заказ ' || NEW.order_id
    FROM recipe_items r
    WHERE r.dish_id = NEW.dish_id;
END;

CREATE TRIGGER tg_item_total AFTER UPDATE OF price, qty ON order_items
BEGIN
    UPDATE orders
       SET total = (SELECT COALESCE(SUM(qty * price), 0) FROM order_items WHERE order_id = NEW.order_id)
     WHERE id = NEW.order_id;
END;

CREATE TRIGGER tg_cook_flow BEFORE UPDATE OF cook_status ON order_items
BEGIN
    SELECT CASE
        WHEN (SELECT status FROM orders WHERE id = NEW.order_id) IN ('закрыт', 'отменён')
        THEN RAISE(ABORT, 'заказ закрыт или отменён')
        WHEN NOT (
            (OLD.cook_status = 'очередь' AND NEW.cook_status = 'готовится')
            OR (OLD.cook_status = 'готовится' AND NEW.cook_status = 'готов')
            OR OLD.cook_status = NEW.cook_status
        )
        THEN RAISE(ABORT, 'кухня: статус меняется только очередь → готовится → готов')
    END;
END;

CREATE TRIGGER tg_cook_done AFTER UPDATE OF cook_status ON order_items
WHEN NEW.cook_status = 'готов' AND OLD.cook_status <> 'готов'
BEGIN
    INSERT INTO stock_moves (ingredient_id, kind, qty, order_item_id, user_id, note)
    SELECT r.ingredient_id, 'списание', r.qty * NEW.qty, NEW.id,
           (SELECT user_id FROM audit_context WHERE id = 1), 'приготовлено, заказ ' || NEW.order_id
    FROM recipe_items r
    WHERE r.dish_id = NEW.dish_id;
END;

CREATE TRIGGER tg_order_status_ins AFTER INSERT ON order_items
BEGIN
    UPDATE orders SET status = CASE
        WHEN EXISTS (SELECT 1 FROM order_items WHERE order_id = NEW.order_id AND cook_status = 'готовится') THEN 'готовится'
        ELSE 'принят'
    END
    WHERE id = NEW.order_id AND status IN ('принят', 'готовится', 'готов', 'подан');
END;

CREATE TRIGGER tg_order_status_upd AFTER UPDATE OF cook_status ON order_items
BEGIN
    UPDATE orders SET status = CASE
        WHEN NOT EXISTS (SELECT 1 FROM order_items WHERE order_id = NEW.order_id AND cook_status <> 'готов') THEN 'готов'
        WHEN EXISTS (SELECT 1 FROM order_items WHERE order_id = NEW.order_id AND cook_status <> 'очередь') THEN 'готовится'
        ELSE 'принят'
    END
    WHERE id = NEW.order_id AND status IN ('принят', 'готовится', 'готов');
END;

-- ---------- Триггеры: оплата и возврат ----------

CREATE TRIGGER tg_payment_check BEFORE INSERT ON payments
BEGIN
    SELECT CASE
        WHEN NEW.kind = 'оплата' AND (SELECT status FROM orders WHERE id = NEW.order_id) <> 'подан'
        THEN RAISE(ABORT, 'оплата возможна только после подачи или выдачи заказа')
        WHEN NEW.kind = 'оплата' AND ABS(NEW.amount - (SELECT total FROM orders WHERE id = NEW.order_id)) > 0.005
        THEN RAISE(ABORT, 'сумма оплаты должна совпадать с суммой заказа')
        WHEN NEW.kind = 'возврат' AND NOT EXISTS (
            SELECT 1 FROM payments p WHERE p.id = NEW.refund_of AND p.kind = 'оплата' AND p.order_id = NEW.order_id
        )
        THEN RAISE(ABORT, 'возврат должен ссылаться на оплату этого заказа')
        WHEN NEW.kind = 'возврат' AND NEW.amount > (SELECT amount FROM payments WHERE id = NEW.refund_of)
             - (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE refund_of = NEW.refund_of) + 0.005
        THEN RAISE(ABORT, 'сумма возвратов больше исходной оплаты')
    END;
END;

CREATE TRIGGER tg_payment_close AFTER INSERT ON payments
WHEN NEW.kind = 'оплата'
BEGIN
    UPDATE orders SET status = 'закрыт', closed_at = NEW.created_at WHERE id = NEW.order_id;
END;

CREATE TRIGGER tg_payment_ro BEFORE UPDATE ON payments
BEGIN
    SELECT RAISE(ABORT, 'платёж нельзя изменить: оформите возврат');
END;

CREATE TRIGGER tg_payment_nodel BEFORE DELETE ON payments
BEGIN
    SELECT RAISE(ABORT, 'платёж нельзя удалить: оформите возврат');
END;

-- ---------- Триггеры: претензии ----------

CREATE TRIGGER tg_claim_order BEFORE INSERT ON claims
WHEN (SELECT status FROM orders WHERE id = NEW.order_id) = 'отменён'
BEGIN
    SELECT RAISE(ABORT, 'по отменённому заказу претензия не оформляется');
END;

CREATE TRIGGER tg_claim_final BEFORE UPDATE ON claims
WHEN OLD.status <> 'новая'
BEGIN
    SELECT RAISE(ABORT, 'решённая претензия не меняется');
END;

-- ---------- Триггеры: закупки и склад ----------

CREATE TRIGGER tg_supply_request_flow BEFORE UPDATE OF status ON supply_requests
WHEN NOT (
    (OLD.status = 'ждёт' AND NEW.status IN ('согласована', 'отклонена'))
    OR (OLD.status = 'согласована' AND NEW.status = 'принята')
    OR OLD.status = NEW.status
)
BEGIN
    SELECT RAISE(ABORT, 'заявка: ждёт → согласована/отклонена → принята');
END;

CREATE TRIGGER tg_supply_in AFTER INSERT ON supplies
BEGIN
    INSERT INTO stock_moves (ingredient_id, kind, qty, supply_id, user_id, note)
    VALUES (NEW.ingredient_id, 'приход', NEW.qty, NEW.id, NEW.received_by, 'партия ' || NEW.id);
END;

CREATE TRIGGER tg_stock_guard BEFORE INSERT ON stock_moves
WHEN NEW.kind = 'порча'
 AND NEW.qty > (SELECT qty - reserved FROM ingredients WHERE id = NEW.ingredient_id) + 0.0005
BEGIN
    SELECT RAISE(ABORT, 'нельзя списать больше свободного остатка');
END;

CREATE TRIGGER tg_stock_apply AFTER INSERT ON stock_moves
BEGIN
    UPDATE ingredients SET
        qty = ROUND(qty + CASE NEW.kind
            WHEN 'приход' THEN NEW.qty
            WHEN 'списание' THEN -NEW.qty
            WHEN 'порча' THEN -NEW.qty
            ELSE 0 END, 3),
        reserved = ROUND(MAX(0, reserved + CASE NEW.kind
            WHEN 'резерв' THEN NEW.qty
            WHEN 'снятие резерва' THEN -NEW.qty
            WHEN 'списание' THEN -NEW.qty
            ELSE 0 END), 3)
    WHERE id = NEW.ingredient_id;
END;

CREATE TRIGGER tg_stock_moves_ro BEFORE UPDATE ON stock_moves
BEGIN
    SELECT RAISE(ABORT, 'складская операция неизменяема');
END;

-- ---------- Аудит: значения до и после ----------

CREATE TRIGGER tg_audit_users_ins AFTER INSERT ON users
BEGIN
    INSERT INTO audit_log (user_id, action, entity, entity_id, new_value)
    VALUES ((SELECT user_id FROM audit_context WHERE id = 1), 'INSERT', 'users', NEW.id,
            json_object('login', NEW.login, 'role_id', NEW.role_id, 'is_active', NEW.is_active));
END;

CREATE TRIGGER tg_audit_users_upd AFTER UPDATE OF role_id, is_active, password_hash ON users
BEGIN
    INSERT INTO audit_log (user_id, action, entity, entity_id, old_value, new_value)
    VALUES ((SELECT user_id FROM audit_context WHERE id = 1), 'UPDATE', 'users', NEW.id,
            json_object('role_id', OLD.role_id, 'is_active', OLD.is_active,
                        'password', CASE WHEN OLD.password_hash = NEW.password_hash THEN 'прежний' ELSE 'старый хеш' END),
            json_object('role_id', NEW.role_id, 'is_active', NEW.is_active,
                        'password', CASE WHEN OLD.password_hash = NEW.password_hash THEN 'прежний' ELSE 'новый хеш' END));
END;

CREATE TRIGGER tg_audit_rbac_ins AFTER INSERT ON role_permissions
BEGIN
    INSERT INTO audit_log (user_id, action, entity, new_value)
    VALUES ((SELECT user_id FROM audit_context WHERE id = 1), 'INSERT', 'role_permissions',
            json_object('role_id', NEW.role_id, 'permission_id', NEW.permission_id));
END;

CREATE TRIGGER tg_audit_rbac_del AFTER DELETE ON role_permissions
BEGIN
    INSERT INTO audit_log (user_id, action, entity, old_value)
    VALUES ((SELECT user_id FROM audit_context WHERE id = 1), 'DELETE', 'role_permissions',
            json_object('role_id', OLD.role_id, 'permission_id', OLD.permission_id));
END;

CREATE TRIGGER tg_audit_res_ins AFTER INSERT ON reservations
BEGIN
    INSERT INTO audit_log (user_id, action, entity, entity_id, new_value)
    VALUES ((SELECT user_id FROM audit_context WHERE id = 1), 'INSERT', 'reservations', NEW.id,
            json_object('table_id', NEW.table_id, 'starts_at', NEW.starts_at, 'guests', NEW.guests, 'status', NEW.status));
END;

CREATE TRIGGER tg_audit_res_upd AFTER UPDATE OF status ON reservations
BEGIN
    INSERT INTO audit_log (user_id, action, entity, entity_id, old_value, new_value)
    VALUES ((SELECT user_id FROM audit_context WHERE id = 1), 'UPDATE', 'reservations', NEW.id,
            json_object('status', OLD.status), json_object('status', NEW.status));
END;

CREATE TRIGGER tg_audit_orders_ins AFTER INSERT ON orders
BEGIN
    INSERT INTO audit_log (user_id, action, entity, entity_id, new_value)
    VALUES ((SELECT user_id FROM audit_context WHERE id = 1), 'INSERT', 'orders', NEW.id,
            json_object('channel', NEW.channel, 'table_id', NEW.table_id, 'guests', NEW.guests, 'status', NEW.status));
END;

CREATE TRIGGER tg_audit_orders_upd AFTER UPDATE OF status ON orders
WHEN OLD.status <> NEW.status
BEGIN
    INSERT INTO audit_log (user_id, action, entity, entity_id, old_value, new_value)
    VALUES ((SELECT user_id FROM audit_context WHERE id = 1), 'UPDATE', 'orders', NEW.id,
            json_object('status', OLD.status, 'total', OLD.total), json_object('status', NEW.status, 'total', NEW.total));
END;

CREATE TRIGGER tg_audit_items_ins AFTER INSERT ON order_items
BEGIN
    INSERT INTO audit_log (user_id, action, entity, entity_id, new_value)
    VALUES ((SELECT user_id FROM audit_context WHERE id = 1), 'INSERT', 'order_items', NEW.id,
            json_object('order_id', NEW.order_id, 'dish_id', NEW.dish_id, 'qty', NEW.qty));
END;

CREATE TRIGGER tg_audit_pay AFTER INSERT ON payments
BEGIN
    INSERT INTO audit_log (user_id, action, entity, entity_id, new_value)
    VALUES ((SELECT user_id FROM audit_context WHERE id = 1), 'INSERT', 'payments', NEW.id,
            json_object('order_id', NEW.order_id, 'kind', NEW.kind, 'method', NEW.method,
                        'amount', NEW.amount, 'refund_of', NEW.refund_of));
END;

CREATE TRIGGER tg_audit_dishes AFTER UPDATE OF price, is_available ON dishes
BEGIN
    INSERT INTO audit_log (user_id, action, entity, entity_id, old_value, new_value)
    VALUES ((SELECT user_id FROM audit_context WHERE id = 1), 'UPDATE', 'dishes', NEW.id,
            json_object('price', OLD.price, 'is_available', OLD.is_available),
            json_object('price', NEW.price, 'is_available', NEW.is_available));
END;

CREATE TRIGGER tg_audit_supply_req AFTER UPDATE OF status ON supply_requests
BEGIN
    INSERT INTO audit_log (user_id, action, entity, entity_id, old_value, new_value)
    VALUES ((SELECT user_id FROM audit_context WHERE id = 1), 'UPDATE', 'supply_requests', NEW.id,
            json_object('status', OLD.status), json_object('status', NEW.status));
END;

CREATE TRIGGER tg_audit_stock AFTER INSERT ON stock_moves
WHEN NEW.kind IN ('приход', 'порча')
BEGIN
    INSERT INTO audit_log (user_id, action, entity, entity_id, new_value)
    VALUES ((SELECT user_id FROM audit_context WHERE id = 1), 'INSERT', 'stock_moves', NEW.id,
            json_object('ingredient_id', NEW.ingredient_id, 'kind', NEW.kind, 'qty', NEW.qty));
END;

CREATE TRIGGER tg_audit_claims_ins AFTER INSERT ON claims
BEGIN
    INSERT INTO audit_log (user_id, action, entity, entity_id, new_value)
    VALUES ((SELECT user_id FROM audit_context WHERE id = 1), 'INSERT', 'claims', NEW.id,
            json_object('order_id', NEW.order_id, 'rating', NEW.rating, 'status', NEW.status));
END;

CREATE TRIGGER tg_audit_claims_upd AFTER UPDATE OF status ON claims
BEGIN
    INSERT INTO audit_log (user_id, action, entity, entity_id, old_value, new_value)
    VALUES ((SELECT user_id FROM audit_context WHERE id = 1), 'UPDATE', 'claims', NEW.id,
            json_object('status', OLD.status), json_object('status', NEW.status, 'resolution', NEW.resolution));
END;

-- ---------- Справочники ----------

INSERT INTO schema_meta (version) VALUES (5);

INSERT INTO settings (key, value) VALUES
    ('name', 'The мясо'),
    ('address', 'Москва, ул. Грильхаус, 7'),
    ('phone', '+7 (495) 000-12-12'),
    ('open_time', '12:00:00'),
    ('close_time', '23:00:00'),
    ('booking_until', '21:00:00'),
    ('booking_hours', '2'),
    ('preorder_hours', '2'),
    ('kitchen_limit', '40');

INSERT INTO audit_context (id, user_id) VALUES (1, NULL);

INSERT INTO crypto_policies (algorithm, key_version, is_active) VALUES ('aes-256-gcm', 1, 1);

INSERT INTO roles (id, code, name) VALUES
    (1, 'dba',        'Администратор базы данных'),
    (2, 'manager',    'Управляющий'),
    (3, 'waiter',     'Официант'),
    (4, 'cook',       'Повар'),
    (5, 'storeman',   'Кладовщик'),
    (6, 'accountant', 'Бухгалтер'),
    (7, 'client',     'Клиент');

INSERT INTO permissions (id, code, name) VALUES
    (1,  'orders.hall',     'Создавать заказы в зале'),
    (2,  'orders.pickup',   'Оформлять самовывоз'),
    (3,  'orders.view_all', 'Видеть все заказы'),
    (4,  'orders.serve',    'Подавать и выдавать заказы'),
    (5,  'orders.cancel',   'Отменять заказы'),
    (6,  'kitchen.work',    'Вести очередь кухни'),
    (7,  'payments.pay',    'Проводить оплату'),
    (8,  'payments.refund', 'Оформлять возврат'),
    (9,  'bookings.create', 'Создавать брони'),
    (10, 'bookings.manage', 'Отмечать приход и отменять брони'),
    (11, 'stock.view',      'Видеть склад'),
    (12, 'stock.write',     'Складские операции: заявка, приёмка, порча'),
    (13, 'supply.approve',  'Согласовывать закупки'),
    (14, 'menu.manage',     'Цены и доступность блюд'),
    (15, 'claims.create',   'Регистрировать претензии'),
    (16, 'claims.resolve',  'Решать претензии'),
    (17, 'reports.view',    'Отчёты'),
    (18, 'admin.users',     'Учётные записи и права'),
    (19, 'admin.db',        'Таблицы, SQL, журнал, бэкапы, шифрование');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM (
    SELECT 'dba' AS role, 'admin.users' AS perm UNION ALL
    SELECT 'dba', 'admin.db' UNION ALL
    SELECT 'manager', 'orders.view_all' UNION ALL
    SELECT 'manager', 'orders.serve' UNION ALL
    SELECT 'manager', 'orders.cancel' UNION ALL
    SELECT 'manager', 'bookings.create' UNION ALL
    SELECT 'manager', 'bookings.manage' UNION ALL
    SELECT 'manager', 'stock.view' UNION ALL
    SELECT 'manager', 'supply.approve' UNION ALL
    SELECT 'manager', 'menu.manage' UNION ALL
    SELECT 'manager', 'claims.create' UNION ALL
    SELECT 'manager', 'claims.resolve' UNION ALL
    SELECT 'manager', 'reports.view' UNION ALL
    SELECT 'waiter', 'orders.hall' UNION ALL
    SELECT 'waiter', 'orders.view_all' UNION ALL
    SELECT 'waiter', 'orders.serve' UNION ALL
    SELECT 'waiter', 'bookings.create' UNION ALL
    SELECT 'waiter', 'bookings.manage' UNION ALL
    SELECT 'waiter', 'claims.create' UNION ALL
    SELECT 'cook', 'orders.view_all' UNION ALL
    SELECT 'cook', 'kitchen.work' UNION ALL
    SELECT 'cook', 'stock.view' UNION ALL
    SELECT 'storeman', 'stock.view' UNION ALL
    SELECT 'storeman', 'stock.write' UNION ALL
    SELECT 'accountant', 'orders.view_all' UNION ALL
    SELECT 'accountant', 'payments.pay' UNION ALL
    SELECT 'accountant', 'payments.refund' UNION ALL
    SELECT 'accountant', 'reports.view' UNION ALL
    SELECT 'client', 'orders.pickup' UNION ALL
    SELECT 'client', 'bookings.create' UNION ALL
    SELECT 'client', 'claims.create'
) x
JOIN roles r ON r.code = x.role
JOIN permissions p ON p.code = x.perm;
