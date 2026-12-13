-- migrate:up
CREATE TABLE customers (
    id varchar(64) PRIMARY KEY CHECK (id COLLATE "C" ~ '^[A-Za-z0-9_-]+$'),
    name text NOT NULL
);

CREATE TABLE orders (
    order_id uuid PRIMARY KEY,
    customer_id varchar(64) NOT NULL REFERENCES customers (id),
    amount_cents integer NOT NULL CHECK (amount_cents BETWEEN 1 AND 1000000),
    currency text NOT NULL DEFAULT 'AUD' CHECK (currency = 'AUD'),
    status text NOT NULL CHECK (status = 'confirmed')
);

CREATE TABLE payments (
    payment_id uuid PRIMARY KEY,
    order_id uuid NOT NULL UNIQUE REFERENCES orders (order_id),
    status text NOT NULL CHECK (status = 'approved')
);

-- migrate:down
DROP TABLE payments;
DROP TABLE orders;
DROP TABLE customers;
