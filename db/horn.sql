-- The мясо — PostgreSQL 14+
-- Скрипт схемы (это НЕ файл данных кластера):
--   D:\CURSOVOY\db\horn.sql
-- Создать БД и загрузить:
--   createdb -U postgres horn
--   psql -U postgres -d horn -f D:\CURSOVOY\db\horn.sql
-- Файлы кластера PostgreSQL (после установки сервера), не один .sqlite:
--   Windows: C:\Program Files\PostgreSQL\<версия>\data
-- Демо-приложение сейчас пишет в SQLite:
--   D:\CURSOVOY\web\data\horn.sqlite
-- Пароль учёток: Horn123!
-- ФИО/телефон/адрес/имя гостя: pgp_sym_encrypt по политике из crypto_policies.
-- Метод выбирает АДБ: SELECT set_crypto_policy('aes128', false, 1);
-- Функция расшифровывает всё старым методом и шифрует новым в одной транзакции.
-- Ключ только в сессии приложения (app.crypto_key), не в таблицах.

BEGIN;

DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE roles (
    id   SMALLINT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL
);

CREATE TABLE users (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    login         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role_id       SMALLINT NOT NULL REFERENCES roles(id),
    full_name     TEXT NOT NULL,
    phone         TEXT,
    phone_hash    TEXT,
    is_active     BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE crypto_policies (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    algorithm   TEXT NOT NULL CHECK (algorithm IN ('aes128', 'aes192', 'aes256', 'bf')),
    key_version INT NOT NULL CHECK (key_version > 0),
    is_active   BOOLEAN NOT NULL DEFAULT FALSE,
    fields_done INT NOT NULL DEFAULT 0,
    changed_by  BIGINT REFERENCES users(id),
    changed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX ux_crypto_one_active ON crypto_policies (is_active) WHERE is_active;

CREATE TABLE employees (
    id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE REFERENCES users(id)
);

CREATE TABLE clients (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    BIGINT NOT NULL UNIQUE REFERENCES users(id),
    full_name  TEXT NOT NULL,
    phone      TEXT NOT NULL,
    phone_hash TEXT NOT NULL UNIQUE,
    address    TEXT
);

CREATE TABLE dining_tables (
    id     SMALLINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    number TEXT NOT NULL UNIQUE,
    seats  SMALLINT NOT NULL CHECK (seats BETWEEN 1 AND 12)
);

CREATE TABLE reservations (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client_id  BIGINT NOT NULL REFERENCES clients(id),
    table_id   SMALLINT NOT NULL REFERENCES dining_tables(id),
    starts_at  TIMESTAMPTZ NOT NULL,
    guests     SMALLINT NOT NULL CHECK (guests BETWEEN 1 AND 12),
    status     TEXT NOT NULL DEFAULT 'подтверждена',
    comment    TEXT,
    preorder   TEXT
);

CREATE TABLE dishes (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code          TEXT NOT NULL UNIQUE,
    name          TEXT NOT NULL,
    category      TEXT NOT NULL,
    price         NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    cook_minutes  SMALLINT NOT NULL DEFAULT 12,
    weight        TEXT,
    description   TEXT
);

CREATE TABLE ingredients (
    id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code    TEXT NOT NULL UNIQUE,
    name    TEXT NOT NULL UNIQUE,
    unit    TEXT NOT NULL DEFAULT 'г',
    qty     NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (qty >= 0),
    min_qty NUMERIC(12,3) NOT NULL DEFAULT 0
);

CREATE TABLE recipe_items (
    dish_id       BIGINT NOT NULL REFERENCES dishes(id) ON DELETE CASCADE,
    ingredient_id BIGINT NOT NULL REFERENCES ingredients(id),
    qty           NUMERIC(12,3) NOT NULL CHECK (qty > 0),
    PRIMARY KEY (dish_id, ingredient_id)
);

CREATE TABLE orders (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    channel     TEXT NOT NULL CHECK (channel IN ('зал', 'самовывоз', 'предзаказ')),
    table_id    SMALLINT REFERENCES dining_tables(id),
    waiter_id   BIGINT REFERENCES employees(id),
    client_id   BIGINT REFERENCES clients(id),
    guests      SMALLINT NOT NULL DEFAULT 1,
    guest_name  TEXT,
    note        TEXT,
    pickup_at   TEXT,
    status      TEXT NOT NULL DEFAULT 'принят',
    total       NUMERIC(12,2) NOT NULL DEFAULT 0,
    paid        BOOLEAN NOT NULL DEFAULT FALSE,
    pay_method  TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE order_items (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id      BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    dish_id       BIGINT NOT NULL REFERENCES dishes(id),
    qty           SMALLINT NOT NULL CHECK (qty > 0),
    price         NUMERIC(10,2) NOT NULL DEFAULT 0,
    cook_status   TEXT NOT NULL DEFAULT 'очередь',
    comment       TEXT,
    cook_minutes  SMALLINT,
    started_at    TIMESTAMPTZ
);

CREATE TABLE payments (
    id       BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id BIGINT NOT NULL REFERENCES orders(id),
    method   TEXT NOT NULL,
    amount   NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    paid_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE suppliers (
    id    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name  TEXT NOT NULL,
    phone TEXT
);

CREATE TABLE supplies (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    supplier_id   BIGINT NOT NULL REFERENCES suppliers(id),
    ingredient_id BIGINT NOT NULL REFERENCES ingredients(id),
    qty           NUMERIC(12,3) NOT NULL CHECK (qty > 0),
    received_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE supply_requests (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    status     TEXT NOT NULL DEFAULT 'ждёт',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE supply_request_items (
    request_id    BIGINT NOT NULL REFERENCES supply_requests(id) ON DELETE CASCADE,
    ingredient_id BIGINT NOT NULL REFERENCES ingredients(id),
    qty           NUMERIC(12,3) NOT NULL CHECK (qty > 0),
    PRIMARY KEY (request_id, ingredient_id)
);

CREATE TABLE audit_log (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    BIGINT REFERENCES users(id),
    action     TEXT NOT NULL,
    entity     TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE VIEW v_one_to_one AS
SELECT u.id AS user_id, u.login, u.full_name, r.code AS role_code,
       e.id AS employee_id, c.id AS client_id,
       CASE
           WHEN r.code = 'client' AND c.id IS NOT NULL AND e.id IS NULL THEN 'ok'
           WHEN r.code <> 'client' AND e.id IS NOT NULL AND c.id IS NULL THEN 'ok'
           ELSE 'broken'
       END AS pair_ok
FROM users u
JOIN roles r ON r.id = u.role_id
LEFT JOIN employees e ON e.user_id = u.id
LEFT JOIN clients c ON c.user_id = u.id;

CREATE VIEW v_stock_low AS
SELECT * FROM ingredients WHERE qty < min_qty;

CREATE OR REPLACE FUNCTION tg_user_1to1() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE rc TEXT;
BEGIN
    SELECT code INTO rc FROM roles WHERE id = NEW.role_id;
    IF rc = 'client' THEN
        INSERT INTO clients (user_id, full_name, phone, phone_hash)
        VALUES (NEW.id, NEW.full_name, COALESCE(NEW.phone, ''), COALESCE(NEW.phone_hash, NEW.login));
    ELSE
        INSERT INTO employees (user_id) VALUES (NEW.id);
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER users_1to1 AFTER INSERT ON users
FOR EACH ROW EXECUTE PROCEDURE tg_user_1to1();

CREATE OR REPLACE FUNCTION tg_item_price() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.price IS NULL OR NEW.price = 0 THEN
        SELECT price INTO NEW.price FROM dishes WHERE id = NEW.dish_id;
    END IF;
    IF NEW.cook_minutes IS NULL THEN
        SELECT cook_minutes INTO NEW.cook_minutes FROM dishes WHERE id = NEW.dish_id;
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER order_items_price BEFORE INSERT ON order_items
FOR EACH ROW EXECUTE PROCEDURE tg_item_price();

CREATE OR REPLACE FUNCTION tg_order_sum() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    UPDATE orders SET total = COALESCE((
        SELECT SUM(qty * price) FROM order_items WHERE order_id = COALESCE(NEW.order_id, OLD.order_id)
    ), 0)
    WHERE id = COALESCE(NEW.order_id, OLD.order_id);
    RETURN NULL;
END;
$$;
CREATE TRIGGER order_items_sum AFTER INSERT OR UPDATE OR DELETE ON order_items
FOR EACH ROW EXECUTE PROCEDURE tg_order_sum();

CREATE OR REPLACE FUNCTION tg_writeoff() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    UPDATE ingredients i
       SET qty = GREATEST(0, i.qty - r.qty * NEW.qty)
      FROM recipe_items r
     WHERE r.dish_id = NEW.dish_id AND r.ingredient_id = i.id;
    RETURN NEW;
END;
$$;
CREATE TRIGGER order_items_writeoff AFTER INSERT ON order_items
FOR EACH ROW EXECUTE PROCEDURE tg_writeoff();

CREATE OR REPLACE FUNCTION tg_order_status() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    UPDATE orders o SET status = CASE
        WHEN o.status IN ('подан', 'оплачен') THEN o.status
        WHEN NOT EXISTS (SELECT 1 FROM order_items WHERE order_id = NEW.order_id AND cook_status <> 'готов') THEN 'готов'
        WHEN EXISTS (SELECT 1 FROM order_items WHERE order_id = NEW.order_id AND cook_status = 'готовится') THEN 'готовится'
        ELSE 'принят'
    END
    WHERE o.id = NEW.order_id;
    RETURN NEW;
END;
$$;
CREATE TRIGGER order_items_status AFTER INSERT OR UPDATE OF cook_status ON order_items
FOR EACH ROW EXECUTE PROCEDURE tg_order_status();

CREATE OR REPLACE FUNCTION tg_supply_stock() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    UPDATE ingredients SET qty = qty + NEW.qty WHERE id = NEW.ingredient_id;
    RETURN NEW;
END;
$$;
CREATE TRIGGER supplies_stock AFTER INSERT ON supplies
FOR EACH ROW EXECUTE PROCEDURE tg_supply_stock();

CREATE OR REPLACE FUNCTION tg_pay() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    UPDATE orders SET paid = TRUE, pay_method = NEW.method, status = 'оплачен' WHERE id = NEW.order_id;
    RETURN NEW;
END;
$$;
CREATE TRIGGER payments_close AFTER INSERT ON payments
FOR EACH ROW EXECUTE PROCEDURE tg_pay();

CREATE OR REPLACE FUNCTION tg_seats() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE cap SMALLINT;
BEGIN
    IF NEW.table_id IS NOT NULL THEN
        SELECT seats INTO cap FROM dining_tables WHERE id = NEW.table_id;
        IF NEW.guests > cap THEN
            RAISE EXCEPTION 'гостей больше, чем мест за столом';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER orders_seats BEFORE INSERT ON orders
FOR EACH ROW EXECUTE PROCEDURE tg_seats();

CREATE OR REPLACE FUNCTION tg_audit() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO audit_log (action, entity)
    VALUES (TG_OP, TG_TABLE_NAME || ' #' || COALESCE(NEW.id, OLD.id)::text);
    RETURN COALESCE(NEW, OLD);
END;
$$;
CREATE TRIGGER audit_users AFTER INSERT OR UPDATE OR DELETE ON users
FOR EACH ROW EXECUTE PROCEDURE tg_audit();
CREATE TRIGGER audit_orders AFTER INSERT OR UPDATE OR DELETE ON orders
FOR EACH ROW EXECUTE PROCEDURE tg_audit();
CREATE TRIGGER audit_payments AFTER INSERT OR UPDATE OR DELETE ON payments
FOR EACH ROW EXECUTE PROCEDURE tg_audit();

CREATE FUNCTION tg_crypto_history_ro() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE'
       OR NEW.algorithm <> OLD.algorithm
       OR NEW.key_version <> OLD.key_version
       OR NEW.changed_by IS DISTINCT FROM OLD.changed_by
       OR NEW.changed_at <> OLD.changed_at THEN
        RAISE EXCEPTION 'история политик шифрования неизменяема';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER crypto_history_ro BEFORE UPDATE OR DELETE ON crypto_policies
FOR EACH ROW EXECUTE PROCEDURE tg_crypto_history_ro();

CREATE FUNCTION pii_key(p_ver INT) RETURNS TEXT LANGUAGE sql STABLE AS $$
    SELECT current_setting('app.crypto_key') || ':v' || p_ver;
$$;

CREATE FUNCTION pii_seal_with(p TEXT, p_algo TEXT, p_ver INT) RETURNS TEXT LANGUAGE sql VOLATILE AS $$
    SELECT CASE WHEN p IS NULL OR p = '' THEN p ELSE
        'pgp:' || p_algo || ':v' || p_ver || ':' ||
        translate(encode(pgp_sym_encrypt(p, pii_key(p_ver), 'cipher-algo=' || p_algo), 'base64'), E'\n', '')
    END;
$$;

CREATE FUNCTION pii_seal(p TEXT) RETURNS TEXT LANGUAGE sql VOLATILE AS $$
    SELECT pii_seal_with(p, algorithm, key_version) FROM crypto_policies WHERE is_active;
$$;

CREATE FUNCTION pii_open(v TEXT) RETURNS TEXT LANGUAGE plpgsql STABLE AS $$
DECLARE
    parts TEXT[];
BEGIN
    IF v IS NULL OR v NOT LIKE 'pgp:%' THEN
        RETURN v;
    END IF;
    parts := string_to_array(v, ':');
    RETURN pgp_sym_decrypt(decode(parts[4], 'base64'), pii_key(substr(parts[3], 2)::INT));
END;
$$;

CREATE FUNCTION pii_index(p_phone TEXT, p_ver INT DEFAULT NULL) RETURNS TEXT LANGUAGE sql STABLE AS $$
    SELECT encode(hmac(
        regexp_replace(p_phone, '\D', '', 'g'),
        pii_key(COALESCE(p_ver, (SELECT key_version FROM crypto_policies WHERE is_active))) || ':index',
        'sha256'), 'hex');
$$;

CREATE FUNCTION set_crypto_policy(p_algo TEXT, p_rotate BOOLEAN, p_actor BIGINT) RETURNS INT
LANGUAGE plpgsql AS $$
DECLARE
    cur crypto_policies%ROWTYPE;
    v_ver INT;
    v_tag TEXT;
    v_fields INT := 0;
    v_n INT;
BEGIN
    LOCK TABLE crypto_policies IN EXCLUSIVE MODE;
    SELECT * INTO cur FROM crypto_policies WHERE is_active;
    v_ver := CASE WHEN p_rotate THEN cur.key_version + 1 ELSE cur.key_version END;
    IF p_algo = cur.algorithm AND v_ver = cur.key_version THEN
        RAISE EXCEPTION 'политика не изменилась';
    END IF;
    v_tag := 'pgp:' || p_algo || ':v' || v_ver || ':%';

    UPDATE users SET
        full_name  = pii_seal_with(pii_open(full_name), p_algo, v_ver),
        phone      = pii_seal_with(pii_open(phone), p_algo, v_ver),
        phone_hash = CASE WHEN phone IS NULL OR phone = '' THEN phone_hash ELSE pii_index(pii_open(phone), v_ver) END;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_fields := v_fields + v_n * 2;

    UPDATE clients SET
        full_name  = pii_seal_with(pii_open(full_name), p_algo, v_ver),
        phone      = pii_seal_with(pii_open(phone), p_algo, v_ver),
        address    = pii_seal_with(pii_open(address), p_algo, v_ver),
        phone_hash = CASE WHEN phone = '' THEN phone_hash ELSE pii_index(pii_open(phone), v_ver) END;
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_fields := v_fields + v_n * 3;

    UPDATE orders SET guest_name = pii_seal_with(pii_open(guest_name), p_algo, v_ver)
    WHERE guest_name IS NOT NULL AND guest_name <> '';
    GET DIAGNOSTICS v_n = ROW_COUNT;
    v_fields := v_fields + v_n;

    IF EXISTS (SELECT 1 FROM users WHERE full_name NOT LIKE v_tag OR (phone <> '' AND phone NOT LIKE v_tag))
       OR EXISTS (SELECT 1 FROM clients WHERE full_name NOT LIKE v_tag OR (phone <> '' AND phone NOT LIKE v_tag)
                  OR (address <> '' AND address NOT LIKE v_tag))
       OR EXISTS (SELECT 1 FROM orders WHERE guest_name <> '' AND guest_name NOT LIKE v_tag) THEN
        RAISE EXCEPTION 'проверка перешифрования не прошла, изменения отменены';
    END IF;

    UPDATE crypto_policies SET is_active = FALSE WHERE is_active;
    INSERT INTO crypto_policies (algorithm, key_version, is_active, fields_done, changed_by)
    VALUES (p_algo, v_ver, TRUE, v_fields, p_actor);
    INSERT INTO audit_log (user_id, action, entity)
    VALUES (p_actor, 'политика шифрования',
            cur.algorithm || ' v' || cur.key_version || ' -> ' || p_algo || ' v' || v_ver);
    RETURN v_fields;
END;
$$;

SELECT set_config('app.crypto_key', 'TheMyaso-app-key-not-in-db', false);

INSERT INTO crypto_policies (algorithm, key_version, is_active) VALUES ('aes256', 1, TRUE);

INSERT INTO roles (id, code, name) VALUES
    (1, 'dba', 'Администратор базы данных'),
    (2, 'manager', 'Управляющий'),
    (3, 'waiter', 'Официант'),
    (4, 'cook', 'Повар'),
    (5, 'storeman', 'Кладовщик'),
    (6, 'accountant', 'Бухгалтер'),
    (7, 'client', 'Клиент');

INSERT INTO users (login, password_hash, role_id, full_name, phone, phone_hash)
SELECT
    v.login,
    crypt('Horn123!', gen_salt('bf')),
    v.role_id,
    pii_seal(v.full_name),
    pii_seal(v.phone),
    pii_index(v.phone)
FROM (VALUES
    ('dba', 1, 'Виктор АДБ', '+79990000001'),
    ('manager', 2, 'Ольга Управляющая', '+79990000002'),
    ('waiter', 3, 'Илья Официант', '+79990000003'),
    ('cook', 4, 'Сергей Повар', '+79990000004'),
    ('storeman', 5, 'Пётр Кладовщик', '+79990000005'),
    ('accountant', 6, 'Елена Бухгалтер', '+79990000006'),
    ('client', 7, 'Анна Клиент', '+79150001122'),
    ('ivan', 7, 'Иван Гость', '+79150003344')
) AS v(login, role_id, full_name, phone);

INSERT INTO dining_tables (number, seats) VALUES
    ('3', 2), ('7', 4), ('9', 6), ('12', 2), ('14', 4), ('18', 8);

INSERT INTO dishes (code, name, category, price, cook_minutes, weight) VALUES
    ('ribeye', 'Рибай', 'стейки', 1890, 18, '320 г'),
    ('striploin', 'Стриплойн', 'стейки', 1690, 16, '280 г'),
    ('filet', 'Филе-миньон', 'стейки', 2490, 14, '220 г'),
    ('tomahawk', 'Томагавк', 'стейки', 4290, 28, '900 г'),
    ('picanha', 'Пиканья', 'стейки', 1590, 16, '300 г'),
    ('flank', 'Фланк', 'стейки', 1390, 12, '280 г'),
    ('tartar', 'Тартар из говядины', 'закуски', 890, 8, '180 г'),
    ('carpaccio', 'Карпаччо', 'закуски', 790, 8, '120 г'),
    ('marrow', 'Мозговая кость', 'закуски', 690, 20, '400 г'),
    ('ribs', 'Рёбра BBQ', 'гриль', 1290, 22, '450 г'),
    ('burger', 'Бургер The мясо', 'гриль', 790, 12, '320 г'),
    ('sausage', 'Колбаски гриль', 'гриль', 890, 14, '250 г'),
    ('mix', 'Ассорти гриль', 'гриль', 2490, 24, '700 г'),
    ('caesar', 'Цезарь с ростбифом', 'салаты', 690, 8, '240 г'),
    ('warm-salad', 'Тёплый салат с телятиной', 'салаты', 750, 10, '260 г'),
    ('potato', 'Картофель гриль', 'гарниры', 290, 12, '200 г'),
    ('corn', 'Кукуруза гриль', 'гарниры', 290, 8, '1 шт'),
    ('onion', 'Лук фри', 'гарниры', 250, 7, '150 г'),
    ('tbone', 'Ти-бон', 'стейки', 2190, 20, '450 г'),
    ('roastbeef', 'Ростбиф', 'закуски', 990, 10, '160 г'),
    ('shashlik', 'Шашлык из говядины', 'гриль', 1190, 18, '320 г'),
    ('brisket', 'Брискет', 'гриль', 1490, 26, '280 г'),
    ('cheesecake', 'Чизкейк', 'десерты', 390, 5, '120 г'),
    ('sauce', 'Соус перечный', 'гарниры', 150, 4, '50 г');

INSERT INTO ingredients (code, name, unit, qty, min_qty) VALUES
    ('beef-ribeye', 'Говядина рибай', 'г', 0, 5000),
    ('beef-strip', 'Говядина стриплойн', 'г', 0, 4000),
    ('beef-filet', 'Вырезка', 'г', 0, 2500),
    ('beef-ribs', 'Рёбра говяжьи', 'г', 0, 4000),
    ('beef-mince', 'Фарш говяжий', 'г', 0, 3000),
    ('bun', 'Булочка бриошь', 'шт', 0, 40),
    ('potato', 'Картофель', 'г', 0, 6000),
    ('beef-flank', 'Фланк', 'г', 0, 2000),
    ('beef-bone', 'Кость мозговая', 'г', 0, 800),
    ('salad', 'Салат романо', 'г', 0, 1000),
    ('corn', 'Кукуруза', 'шт', 0, 20),
    ('onion', 'Лук', 'г', 0, 1500),
    ('cheese', 'Сливочный сыр', 'г', 0, 400);

INSERT INTO recipe_items (dish_id, ingredient_id, qty)
SELECT d.id, i.id, x.qty
FROM (VALUES
    ('ribeye', 'beef-ribeye', 320), ('striploin', 'beef-strip', 280), ('filet', 'beef-filet', 220),
    ('tomahawk', 'beef-ribeye', 900), ('picanha', 'beef-strip', 300), ('flank', 'beef-flank', 280),
    ('tartar', 'beef-filet', 150), ('carpaccio', 'beef-filet', 120), ('marrow', 'beef-bone', 400),
    ('ribs', 'beef-ribs', 450), ('burger', 'beef-mince', 180), ('burger', 'bun', 1),
    ('sausage', 'beef-mince', 250), ('mix', 'beef-ribs', 250), ('mix', 'beef-mince', 180),
    ('mix', 'beef-strip', 200), ('caesar', 'beef-strip', 80), ('caesar', 'salad', 120),
    ('warm-salad', 'beef-flank', 90), ('warm-salad', 'salad', 140), ('potato', 'potato', 200),
    ('corn', 'corn', 1), ('onion', 'onion', 150), ('tbone', 'beef-strip', 450),
    ('roastbeef', 'beef-strip', 160), ('shashlik', 'beef-flank', 320), ('brisket', 'beef-ribs', 280),
    ('cheesecake', 'cheese', 120), ('sauce', 'onion', 20)
) AS x(dc, ic, qty)
JOIN dishes d ON d.code = x.dc
JOIN ingredients i ON i.code = x.ic;

INSERT INTO suppliers (name, phone) VALUES
    ('PrimeBeef', '+79361359954'),
    ('FarmGreen', '+74951230011');

INSERT INTO supplies (supplier_id, ingredient_id, qty)
SELECT 1, i.id, x.qty FROM (VALUES
    ('beef-ribeye', 4200), ('beef-strip', 6100), ('beef-filet', 2800), ('beef-ribs', 2800),
    ('beef-mince', 3100), ('bun', 18), ('potato', 9000), ('beef-flank', 2400), ('beef-bone', 1600)
) AS x(code, qty) JOIN ingredients i ON i.code = x.code;

INSERT INTO supplies (supplier_id, ingredient_id, qty)
SELECT 2, i.id, x.qty FROM (VALUES
    ('salad', 1400), ('corn', 24), ('onion', 3000), ('cheese', 900)
) AS x(code, qty) JOIN ingredients i ON i.code = x.code;

INSERT INTO reservations (client_id, table_id, starts_at, guests, status, comment, preorder)
SELECT c.id, t.id, date_trunc('day', now()) + INTERVAL '19 hours', 4, 'подтверждена', 'У окна', 'Рибай, Цезарь'
FROM clients c JOIN users u ON u.id = c.user_id
JOIN dining_tables t ON t.number = '14'
WHERE u.login = 'client';

INSERT INTO orders (channel, table_id, waiter_id, client_id, guests, guest_name, status)
SELECT 'зал', t.id, e.id, c.id, 2, pii_seal('Анна Клиент'), 'принят'
FROM dining_tables t
JOIN employees e ON e.user_id = (SELECT id FROM users WHERE login = 'waiter')
JOIN clients c ON c.user_id = (SELECT id FROM users WHERE login = 'client')
WHERE t.number = '12';

INSERT INTO order_items (order_id, dish_id, qty, cook_status, comment, started_at)
SELECT o.id, d.id, 1, 'готовится', 'прожарка medium', now() - INTERVAL '8 minutes'
FROM orders o, dishes d WHERE o.channel = 'зал' AND d.code = 'ribeye';

INSERT INTO order_items (order_id, dish_id, qty, cook_status)
SELECT o.id, d.id, 1, 'очередь' FROM orders o, dishes d WHERE o.channel = 'зал' AND d.code = 'potato';

INSERT INTO orders (channel, client_id, guests, guest_name, pickup_at, status)
SELECT 'самовывоз', c.id, 1, pii_seal('Анна Клиент'), '18:00', 'принят'
FROM clients c JOIN users u ON u.id = c.user_id WHERE u.login = 'client';

INSERT INTO order_items (order_id, dish_id, qty, cook_status)
SELECT o.id, d.id, 2, 'готов' FROM orders o, dishes d WHERE o.channel = 'самовывоз' AND d.code = 'burger';

INSERT INTO payments (order_id, method, amount)
SELECT id, 'карта', total FROM orders WHERE channel = 'самовывоз';

INSERT INTO orders (channel, table_id, client_id, guests, guest_name, note, status)
SELECT 'предзаказ', t.id, c.id, 4, pii_seal('Анна Клиент'), 'к брони стол 14', 'принят'
FROM dining_tables t
JOIN clients c ON c.user_id = (SELECT id FROM users WHERE login = 'client')
WHERE t.number = '14';

INSERT INTO order_items (order_id, dish_id, qty, cook_status)
SELECT o.id, d.id, 1, 'очередь'
FROM orders o, dishes d WHERE o.channel = 'предзаказ' AND d.code IN ('ribeye', 'caesar');

INSERT INTO supply_requests (status) VALUES ('ждёт');
INSERT INTO supply_request_items (request_id, ingredient_id, qty)
SELECT 1, id, CASE code WHEN 'beef-ribeye' THEN 2000 WHEN 'beef-ribs' THEN 2000 ELSE 40 END
FROM ingredients WHERE code IN ('beef-ribeye', 'beef-ribs', 'bun');

COMMIT;
