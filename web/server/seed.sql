-- Демо-данные. Все учётки: пароль Horn123! (scrypt с солью).
-- ФИО и телефоны вставляются открытым текстом и шифруются приложением при первом запуске.
-- Операции идут через те же триггеры, что и в работе: резерв, списание, приход, закрытие заказа, аудит.

INSERT INTO users (login, password_hash, role_id, full_name, phone) VALUES
    ('dba',        'scrypt$cDQnQxw8zu8t8wjSJKnJUw$j3XCUetMpzM9zMeVUy9I7PIRplJN1ZV_nE1eJ2QRukQ', 1, 'Виктор АДБ',        '+79990000001'),
    ('manager',    'scrypt$KaDJED57MZDmr6mVRwf4KA$bMoH7ifKXOvaBEnMYxa6o7V-BdfolkMn-6oPqanJG88', 2, 'Ольга Управляющая', '+79990000002'),
    ('waiter',     'scrypt$RjESLIWFAK_KcjQHLbTohw$mdL5VDhhz4d7EFvPMkSGIKEVEPO6w2zLeJJGTZm8Tfc', 3, 'Илья Официант',     '+79990000003'),
    ('cook',       'scrypt$Ebqa7xxqSrZTVjvH88dwnQ$Bq-U1oUHn_RZywQcZGPgzb8psxRac_Iiij74RlLfwjM', 4, 'Сергей Повар',      '+79990000004'),
    ('storeman',   'scrypt$ww_65rv8atait_AW17ZthA$mK0qvzGYpA8F67GQJiTDsZuAhSIgZwnNeP77nhtLhLs', 5, 'Пётр Кладовщик',    '+79990000005'),
    ('accountant', 'scrypt$oxzkLwyPVS8-Yj2kCQvWGw$lFA0VnFsRKDxTi_BO5M_PfQZ5eJ667xkpSq_hEolUu0', 6, 'Елена Бухгалтер',   '+79990000006'),
    ('client',     'scrypt$bkZlzl2c5EWsnZ3Pyxf3KQ$BI08qcTh8ZYLxXlU5xfqyrF0B-Wz1_1_5cHpSQ1wUcI', 7, 'Анна Клиент',       '+79150001122'),
    ('ivan',       'scrypt$gJ7I3S7tJDrE1AhqQNr2IA$AI-EluACCzAbygrpxpM_nfysR0G7patKDu6qNEaS4Dc', 7, 'Иван Гость',        '+79150003344');

UPDATE clients SET preferences = 'прожарка medium, стол у окна' WHERE user_id = (SELECT id FROM users WHERE login = 'client');
UPDATE clients SET preferences = 'без лука' WHERE user_id = (SELECT id FROM users WHERE login = 'ivan');

INSERT INTO dining_tables (number, zone, seats) VALUES
    (3, 'зал', 2), (7, 'зал', 4), (9, 'зал', 6), (12, 'зал', 2), (14, 'веранда', 4), (18, 'веранда', 8);

INSERT INTO categories (code, name, sort) VALUES
    ('steaks', 'Стейки', 1),
    ('grill', 'Гриль', 2),
    ('starters', 'Закуски', 3),
    ('salads', 'Салаты', 4),
    ('sides', 'Гарниры и соусы', 5),
    ('desserts', 'Десерты', 6);

INSERT INTO dishes (code, category_id, name, price, cook_minutes, weight, description, image_url)
SELECT x.code, c.id, x.name, x.price, x.cook, x.weight, x.descr, x.img
FROM (
    SELECT 'ribeye' AS code, 'steaks' AS cat, 'Рибай' AS name, 1890 AS price, 18 AS cook, '320 г' AS weight, 'Мраморная говядина, уголь, морская соль.' AS descr, 'https://images.unsplash.com/photo-1600891964092-4316c288032e?auto=format&fit=crop&w=600&q=70' AS img UNION ALL
    SELECT 'striploin', 'steaks', 'Стриплойн', 1690, 16, '280 г', 'Сочный стейк с перечной корочкой.', 'https://images.unsplash.com/photo-1558030006-450675393462?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'filet', 'steaks', 'Филе-миньон', 2490, 14, '220 г', 'Нежная вырезка, сливочное масло, тимьян.', 'https://images.unsplash.com/photo-1588168333986-5078d3ae3976?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'tomahawk', 'steaks', 'Томагавк', 4290, 28, '900 г', 'На компанию. На кости, уголь.', 'https://images.unsplash.com/photo-1603360946369-dc9bb6258143?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'picanha', 'steaks', 'Пиканья', 1590, 16, '300 г', 'Бразильский срез, жировая шапка.', 'https://images.unsplash.com/photo-1529692236671-f1f6cf9683ba?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'flank', 'steaks', 'Фланк', 1390, 12, '280 г', 'Тонкий стейк, соус чимичурри.', 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'tbone', 'steaks', 'Ти-бон', 2190, 20, '450 г', 'Два среза на кости, уголь.', 'https://images.unsplash.com/photo-1546964124-0cce460f38ef?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'ribs', 'grill', 'Рёбра BBQ', 1290, 22, '450 г', 'Томление 8 часов, домашний соус.', 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'burger', 'grill', 'Бургер The мясо', 790, 12, '320 г', 'Котлета 180 г, чеддер, соус ресторана.', 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'sausage', 'grill', 'Колбаски гриль', 890, 14, '250 г', 'Домашние, горчица, лук.', 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'mix', 'grill', 'Ассорти гриль', 2490, 24, '700 г', 'Рёбра, колбаски, стриплойн.', 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'shashlik', 'grill', 'Шашлык из говядины', 1190, 18, '320 г', 'Маринад, лук, лаваш.', 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'brisket', 'grill', 'Брискет', 1490, 26, '280 г', 'Томление, соус BBQ.', 'https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'tartar', 'starters', 'Тартар из говядины', 890, 8, '180 г', 'Рукола, пармезан, крутоны.', 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'carpaccio', 'starters', 'Карпаччо', 790, 8, '120 г', 'Тонкая нарезка, каперсы, оливковое масло.', 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'marrow', 'starters', 'Мозговая кость', 690, 20, '400 г', 'Запечённая кость, соль, гренки.', 'https://images.unsplash.com/photo-1432139555190-58524dae6a55?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'roastbeef', 'starters', 'Ростбиф', 990, 10, '160 г', 'Ростбиф, хрен, микрозелень.', 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'caesar', 'salads', 'Цезарь с ростбифом', 690, 8, '240 г', 'Ростбиф, яйцо, пармезан.', 'https://images.unsplash.com/photo-1546793665-c74683f339c1?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'warm-salad', 'salads', 'Тёплый салат с телятиной', 750, 10, '260 г', 'Телятина, рукола, вяленые томаты.', 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'potato', 'sides', 'Картофель гриль', 290, 12, '200 г', 'С розмарином и чесночным маслом.', 'https://images.unsplash.com/photo-1518013431117-eb1465fa5752?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'corn', 'sides', 'Кукуруза гриль', 290, 8, '1 шт', 'Масло, паприка, лайм.', 'https://images.unsplash.com/photo-1551754655-cd27e38d2076?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'onion', 'sides', 'Лук фри', 250, 7, '150 г', 'Хрустящий, соус ранч.', 'https://images.unsplash.com/photo-1639024471283-03518883512d?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'sauce', 'sides', 'Соус перечный', 150, 4, '50 г', 'Сливки, перец, коньяк.', 'https://images.unsplash.com/photo-1472476443507-c7a5948772fc?auto=format&fit=crop&w=600&q=70' UNION ALL
    SELECT 'cheesecake', 'desserts', 'Чизкейк', 390, 5, '120 г', 'Нью-Йорк, ягодный соус.', 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=600&q=70'
) x
JOIN categories c ON c.code = x.cat;

INSERT INTO ingredients (code, name, unit, min_qty, shelf_days) VALUES
    ('beef-ribeye', 'Говядина рибай',     'кг', 5,   5),
    ('beef-strip',  'Говядина стриплойн', 'кг', 4,   5),
    ('beef-filet',  'Вырезка',            'кг', 2.5, 5),
    ('beef-ribs',   'Рёбра говяжьи',      'кг', 4,   5),
    ('beef-mince',  'Фарш говяжий',       'кг', 3,   2),
    ('beef-flank',  'Фланк',              'кг', 2,   5),
    ('beef-bone',   'Кость мозговая',     'кг', 0.8, 5),
    ('bun',         'Булочка бриошь',     'шт', 40,  3),
    ('potato',      'Картофель',          'кг', 6,   14),
    ('salad',       'Салат романо',       'кг', 1,   2),
    ('corn',        'Кукуруза',           'шт', 20,  7),
    ('onion',       'Лук',                'кг', 1.5, 14),
    ('cheese',      'Сливочный сыр',      'кг', 0.4, 10);

INSERT INTO recipe_items (dish_id, ingredient_id, qty)
SELECT d.id, i.id, x.qty
FROM (
    SELECT 'ribeye' AS dc, 'beef-ribeye' AS ic, 0.32 AS qty UNION ALL
    SELECT 'striploin', 'beef-strip', 0.28 UNION ALL
    SELECT 'filet', 'beef-filet', 0.22 UNION ALL
    SELECT 'tomahawk', 'beef-ribeye', 0.9 UNION ALL
    SELECT 'picanha', 'beef-strip', 0.3 UNION ALL
    SELECT 'flank', 'beef-flank', 0.28 UNION ALL
    SELECT 'tbone', 'beef-strip', 0.45 UNION ALL
    SELECT 'ribs', 'beef-ribs', 0.45 UNION ALL
    SELECT 'burger', 'beef-mince', 0.18 UNION ALL
    SELECT 'burger', 'bun', 1 UNION ALL
    SELECT 'sausage', 'beef-mince', 0.25 UNION ALL
    SELECT 'mix', 'beef-ribs', 0.25 UNION ALL
    SELECT 'mix', 'beef-mince', 0.18 UNION ALL
    SELECT 'mix', 'beef-strip', 0.2 UNION ALL
    SELECT 'shashlik', 'beef-flank', 0.32 UNION ALL
    SELECT 'shashlik', 'onion', 0.05 UNION ALL
    SELECT 'brisket', 'beef-ribs', 0.28 UNION ALL
    SELECT 'tartar', 'beef-filet', 0.15 UNION ALL
    SELECT 'carpaccio', 'beef-filet', 0.12 UNION ALL
    SELECT 'marrow', 'beef-bone', 0.4 UNION ALL
    SELECT 'roastbeef', 'beef-strip', 0.16 UNION ALL
    SELECT 'caesar', 'beef-strip', 0.08 UNION ALL
    SELECT 'caesar', 'salad', 0.12 UNION ALL
    SELECT 'warm-salad', 'beef-flank', 0.09 UNION ALL
    SELECT 'warm-salad', 'salad', 0.14 UNION ALL
    SELECT 'potato', 'potato', 0.2 UNION ALL
    SELECT 'corn', 'corn', 1 UNION ALL
    SELECT 'onion', 'onion', 0.15 UNION ALL
    SELECT 'sauce', 'onion', 0.02 UNION ALL
    SELECT 'cheesecake', 'cheese', 0.12
) x
JOIN dishes d ON d.code = x.dc
JOIN ingredients i ON i.code = x.ic;

INSERT INTO suppliers (name, inn, phone, terms) VALUES
    ('PrimeBeef', '7701234567', '+79361359954', 'Мясо охлаждённое. Поставка за 24 ч, отсрочка 7 дней.'),
    ('FarmGreen', '5009876543', '+74951230011', 'Овощи, хлеб, молочное. Поставка за 48 ч, предоплата.');

UPDATE ingredients SET supplier_id = (
    SELECT id FROM suppliers
    WHERE name = CASE WHEN ingredients.code LIKE 'beef-%' THEN 'PrimeBeef' ELSE 'FarmGreen' END
);

-- Закупка неделю назад: заявка кладовщика → согласование управляющего → приёмка партиями

UPDATE audit_context SET user_id = (SELECT id FROM users WHERE login = 'storeman');

INSERT INTO supply_requests (supplier_id, status, created_by, created_at)
SELECT s.id, 'ждёт', u.id, datetime('now','localtime','-7 days','start of day','+10 hours')
FROM suppliers s, users u WHERE u.login = 'storeman' ORDER BY s.id;

INSERT INTO supply_request_items (request_id, ingredient_id, qty, unit_price)
SELECT (SELECT r.id FROM supply_requests r WHERE r.supplier_id = i.supplier_id), i.id, x.qty, x.price
FROM (
    SELECT 'beef-ribeye' AS code, 14 AS qty, 2400 AS price UNION ALL
    SELECT 'beef-strip', 16, 2100 UNION ALL
    SELECT 'beef-filet', 6, 3200 UNION ALL
    SELECT 'beef-ribs', 5, 780 UNION ALL
    SELECT 'beef-mince', 9, 690 UNION ALL
    SELECT 'beef-flank', 8, 1350 UNION ALL
    SELECT 'beef-bone', 3, 240 UNION ALL
    SELECT 'bun', 30, 35 UNION ALL
    SELECT 'potato', 20, 45 UNION ALL
    SELECT 'salad', 4, 380 UNION ALL
    SELECT 'corn', 30, 60 UNION ALL
    SELECT 'onion', 6, 40 UNION ALL
    SELECT 'cheese', 2, 900
) x
JOIN ingredients i ON i.code = x.code;

UPDATE audit_context SET user_id = (SELECT id FROM users WHERE login = 'manager');
UPDATE supply_requests
   SET status = 'согласована', decided_by = (SELECT id FROM users WHERE login = 'manager'),
       decided_at = datetime(created_at, '+2 hours');

UPDATE audit_context SET user_id = (SELECT id FROM users WHERE login = 'storeman');
INSERT INTO supplies (request_id, supplier_id, ingredient_id, qty, unit_price, expires_at, received_by, received_at)
SELECT r.id, r.supplier_id, ri.ingredient_id, ri.qty, ri.unit_price,
       date('now','localtime', '+' || i.shelf_days || ' days'),
       (SELECT id FROM users WHERE login = 'storeman'),
       datetime(r.created_at, '+1 day')
FROM supply_requests r
JOIN supply_request_items ri ON ri.request_id = r.id
JOIN ingredients i ON i.id = ri.ingredient_id;
UPDATE supply_requests SET status = 'принята';

-- Неделя работы зала: 18 закрытых заказов → кухня → подача → оплата

UPDATE audit_context SET user_id = (SELECT id FROM users WHERE login = 'waiter');

WITH RECURSIVE k(n) AS (SELECT 0 UNION ALL SELECT n + 1 FROM k WHERE n < 17)
INSERT INTO orders (channel, table_id, waiter_id, client_id, guests, guest_name, status, created_at)
SELECT 'зал', t.id, e.id, c.id, 2,
       CASE WHEN n % 2 = 0 THEN 'Анна Клиент' ELSE 'Иван Гость' END,
       'принят',
       datetime('now','localtime','start of day', '-' || (6 - n / 3) || ' days', '+' || (13 + (n % 3) * 3) || ' hours')
FROM k
JOIN dining_tables t ON t.number = CASE n % 6 WHEN 0 THEN 3 WHEN 1 THEN 7 WHEN 2 THEN 9 WHEN 3 THEN 12 WHEN 4 THEN 14 ELSE 18 END
JOIN employees e ON e.user_id = (SELECT id FROM users WHERE login = 'waiter')
JOIN clients c ON c.user_id = (SELECT id FROM users WHERE login = CASE WHEN n % 2 = 0 THEN 'client' ELSE 'ivan' END)
ORDER BY n;

WITH m(i, code) AS (
    VALUES (0, 'ribeye'), (1, 'potato'), (2, 'burger'), (3, 'caesar'), (4, 'ribs'), (5, 'corn'),
           (6, 'striploin'), (7, 'onion'), (8, 'filet'), (9, 'cheesecake'), (10, 'shashlik'), (11, 'tartar')
)
INSERT INTO order_items (order_id, dish_id, qty)
SELECT o.id, d.id, 1 FROM orders o JOIN m ON m.i = (o.id - 1) % 12 JOIN dishes d ON d.code = m.code WHERE o.id <= 18
UNION ALL
SELECT o.id, d.id, 1 FROM orders o JOIN m ON m.i = (o.id + 4) % 12 JOIN dishes d ON d.code = m.code WHERE o.id <= 18;

UPDATE audit_context SET user_id = (SELECT id FROM users WHERE login = 'cook');
UPDATE order_items
   SET cook_status = 'готовится', started_at = datetime((SELECT created_at FROM orders WHERE id = order_id), '+5 minutes')
 WHERE order_id <= 18;
UPDATE order_items
   SET cook_status = 'готов', done_at = datetime(started_at, '+' || cook_minutes || ' minutes')
 WHERE order_id <= 18;

UPDATE audit_context SET user_id = (SELECT id FROM users WHERE login = 'waiter');
UPDATE orders SET status = 'подан' WHERE id <= 18;

UPDATE audit_context SET user_id = (SELECT id FROM users WHERE login = 'accountant');
INSERT INTO payments (order_id, kind, method, amount, user_id, created_at)
SELECT id, 'оплата', CASE id % 3 WHEN 0 THEN 'карта' WHEN 1 THEN 'наличные' ELSE 'СБП' END,
       total, (SELECT id FROM users WHERE login = 'accountant'), datetime(created_at, '+90 minutes')
FROM orders WHERE id <= 18 ORDER BY id;

-- Претензия → решение управляющего → частичный возврат бухгалтером

UPDATE audit_context SET user_id = (SELECT id FROM users WHERE login = 'client');
INSERT INTO claims (order_id, author_id, rating, text, created_at)
SELECT 5, id, 2, 'Стейк пересушен, просили medium.', datetime('now','localtime','-4 days','start of day','+20 hours')
FROM users WHERE login = 'client';

UPDATE audit_context SET user_id = (SELECT id FROM users WHERE login = 'manager');
UPDATE claims
   SET status = 'решена', resolution = 'Извинились, возврат 500 ₽ за блюдо.',
       resolved_by = (SELECT id FROM users WHERE login = 'manager'),
       resolved_at = datetime(created_at, '+1 hour')
 WHERE order_id = 5;

UPDATE audit_context SET user_id = (SELECT id FROM users WHERE login = 'accountant');
INSERT INTO payments (order_id, kind, method, amount, refund_of, reason, user_id, created_at)
SELECT 5, 'возврат', p.method, 500, p.id, 'претензия: стейк пересушен', u.id,
       datetime('now','localtime','-4 days','start of day','+21 hours')
FROM payments p, users u
WHERE p.order_id = 5 AND p.kind = 'оплата' AND u.login = 'accountant';

UPDATE audit_context SET user_id = (SELECT id FROM users WHERE login = 'ivan');
INSERT INTO claims (order_id, author_id, rating, text, created_at)
SELECT 8, id, 3, 'Долго ждали гарнир.', datetime('now','localtime','-2 days','start of day','+18 hours')
FROM users WHERE login = 'ivan';

-- Текущая смена

UPDATE audit_context SET user_id = (SELECT id FROM users WHERE login = 'waiter');
INSERT INTO orders (channel, table_id, waiter_id, client_id, guests, guest_name, note)
SELECT 'зал', t.id, e.id, c.id, 2, 'Анна Клиент', 'счёт вместе'
FROM dining_tables t
JOIN employees e ON e.user_id = (SELECT id FROM users WHERE login = 'waiter')
JOIN clients c ON c.user_id = (SELECT id FROM users WHERE login = 'client')
WHERE t.number = 12;

INSERT INTO order_items (order_id, dish_id, qty, comment)
SELECT (SELECT MAX(id) FROM orders), id, 1, CASE code WHEN 'ribeye' THEN 'прожарка medium' ELSE NULL END
FROM dishes WHERE code IN ('ribeye', 'potato') ORDER BY id;

UPDATE audit_context SET user_id = (SELECT id FROM users WHERE login = 'cook');
UPDATE order_items SET cook_status = 'готовится', started_at = datetime('now','localtime','-8 minutes')
 WHERE order_id = (SELECT MAX(id) FROM orders) AND dish_id = (SELECT id FROM dishes WHERE code = 'ribeye');

UPDATE audit_context SET user_id = (SELECT id FROM users WHERE login = 'client');
INSERT INTO orders (channel, client_id, guests, guest_name, ready_at)
SELECT 'самовывоз', c.id, 1, 'Анна Клиент', datetime('now','localtime','start of day','+19 hours')
FROM clients c WHERE c.user_id = (SELECT id FROM users WHERE login = 'client');

INSERT INTO order_items (order_id, dish_id, qty)
SELECT (SELECT MAX(id) FROM orders), id, 2 FROM dishes WHERE code = 'burger';

UPDATE audit_context SET user_id = (SELECT id FROM users WHERE login = 'cook');
UPDATE order_items SET cook_status = 'готовится', started_at = datetime('now','localtime','-20 minutes')
 WHERE order_id = (SELECT MAX(id) FROM orders);
UPDATE order_items SET cook_status = 'готов', done_at = datetime('now','localtime','-6 minutes')
 WHERE order_id = (SELECT MAX(id) FROM orders);

UPDATE audit_context SET user_id = (SELECT id FROM users WHERE login = 'client');
INSERT INTO reservations (client_id, table_id, starts_at, ends_at, guests, comment, created_by)
SELECT c.id, t.id,
       datetime('now','localtime','start of day','+1 day','+19 hours'),
       datetime('now','localtime','start of day','+1 day','+21 hours'),
       4, 'У окна', c.user_id
FROM clients c, dining_tables t
WHERE c.user_id = (SELECT id FROM users WHERE login = 'client') AND t.number = 14;

INSERT INTO orders (channel, table_id, client_id, reservation_id, guests, guest_name, ready_at, note)
SELECT 'предзаказ', r.table_id, r.client_id, r.id, r.guests, 'Анна Клиент', r.starts_at, 'к брони'
FROM reservations r WHERE r.id = (SELECT MAX(id) FROM reservations);

INSERT INTO order_items (order_id, dish_id, qty)
SELECT (SELECT MAX(id) FROM orders), id, 1 FROM dishes WHERE code IN ('ribeye', 'caesar') ORDER BY id;

UPDATE audit_context SET user_id = (SELECT id FROM users WHERE login = 'waiter');
INSERT INTO reservations (client_id, table_id, starts_at, ends_at, guests, comment, created_by)
SELECT c.id, t.id,
       datetime('now','localtime','start of day','+20 hours'),
       datetime('now','localtime','start of day','+22 hours'),
       5, 'День рождения', (SELECT id FROM users WHERE login = 'waiter')
FROM clients c, dining_tables t
WHERE c.user_id = (SELECT id FROM users WHERE login = 'ivan') AND t.number = 9;

-- Заявка по минимальным остаткам ждёт согласования

UPDATE audit_context SET user_id = (SELECT id FROM users WHERE login = 'storeman');
INSERT INTO supply_requests (supplier_id, created_by)
SELECT s.id, u.id FROM suppliers s, users u WHERE s.name = 'PrimeBeef' AND u.login = 'storeman';

INSERT INTO supply_request_items (request_id, ingredient_id, qty, unit_price)
SELECT (SELECT MAX(id) FROM supply_requests), i.id, x.qty, x.price
FROM (
    SELECT 'beef-ribs' AS code, 6 AS qty, 790 AS price UNION ALL
    SELECT 'beef-mince', 4, 700
) x
JOIN ingredients i ON i.code = x.code;

UPDATE audit_context SET user_id = NULL;
