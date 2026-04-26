DROP TABLE IF EXISTS reservations;
DROP TABLE IF EXISTS flights;
DROP TABLE IF EXISTS customers;
DROP TABLE IF EXISTS employees;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    id_number TEXT UNIQUE NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('customer', 'flight_manager', 'system_admin')),
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE customers (
    user_id INTEGER PRIMARY KEY,
    vat_number TEXT NOT NULL,
    address TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE employees (
    user_id INTEGER PRIMARY KEY,
    employee_code TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE flights (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    flight_number TEXT UNIQUE NOT NULL,
    aircraft TEXT NOT NULL,
    flight_date TEXT NOT NULL,
    flight_time TEXT NOT NULL,
    total_seats INTEGER NOT NULL,
    num_rows INTEGER NOT NULL,
    seats_per_row INTEGER NOT NULL,
    business_rows INTEGER NOT NULL,
    status TEXT DEFAULT 'CREATED' CHECK(status IN ('CREATED', 'STAFFED', 'COMPLETED', 'CANCELLED')),
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL,
    flight_id INTEGER NOT NULL,
    reservation_date TEXT DEFAULT (datetime('now')),
    modified_date TEXT DEFAULT (datetime('now')),
    type TEXT NOT NULL CHECK(type IN ('BUSINESS', 'NORMAL', 'ECONOMY')),
    seat_row INTEGER,
    seat_column INTEGER,
    status TEXT DEFAULT 'CREATED' CHECK(status IN ('CREATED', 'COMPLETED', 'CANCELLED')),
    FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (flight_id) REFERENCES flights(id) ON DELETE CASCADE
);

CREATE TRIGGER update_users_timestamp AFTER UPDATE ON users
BEGIN
    UPDATE users SET updated_at = datetime('now') WHERE id = NEW.id;
END;

CREATE TRIGGER update_flights_timestamp AFTER UPDATE ON flights
BEGIN
    UPDATE flights SET updated_at = datetime('now') WHERE id = NEW.id;
END;

CREATE TRIGGER update_reservations_timestamp AFTER UPDATE ON reservations
BEGIN
    UPDATE reservations SET modified_date = datetime('now') WHERE id = NEW.id;
END;
