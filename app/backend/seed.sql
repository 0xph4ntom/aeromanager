INSERT INTO users (username, email, password_hash, first_name, last_name, id_number, role, is_active)
VALUES ('admin', 'admin@aeromanager.com', '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/X4.VTtYA.qGZvKG6', 'System', 'Administrator', 'ADMIN001', 'system_admin', 1);

INSERT INTO employees (user_id, employee_code)
VALUES ((SELECT id FROM users WHERE username = 'admin'), 'EMP001');
