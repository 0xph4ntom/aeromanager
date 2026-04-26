import os
import re
import bcrypt
import pandas as pd
from datetime import datetime, timedelta
from functools import wraps
from flask import Flask, request, jsonify, session, send_from_directory
from flask_cors import CORS
from config import Config
from db import get_db, init_db, run_seed

app = Flask(__name__, static_folder=os.path.join(os.path.dirname(__file__), '../dist'))
app.secret_key = Config.SECRET_KEY
app.config['PERMANENT_SESSION_LIFETIME'] = timedelta(minutes=Config.SESSION_TIMEOUT_MINUTES)
CORS(app, supports_credentials=True, origins=["http://localhost:5173", "http://localhost:3000"])

# XSS helpers
def sanitize_input(val):
    if val is None:
        return None
    val = str(val).strip()
    dangerous = re.compile(r'<script|javascript:|on\w+\s*=|<iframe|<object|<embed', re.IGNORECASE)
    if dangerous.search(val):
        return None
    return val

def sanitize_dict(d):
    return {k: sanitize_input(v) for k, v in d.items()}

# Auth helpers
def hash_password(password):
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def check_password(password, hashed):
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def login_required(role=None):
    def decorator(f):
        @wraps(f)
        def wrapper(*args, **kwargs):
            if 'user_id' not in session:
                return jsonify({"error": "Unauthorized"}), 401
            if 'last_activity' in session:
                last = datetime.fromisoformat(session['last_activity'])
                if datetime.utcnow() - last > timedelta(minutes=Config.SESSION_TIMEOUT_MINUTES):
                    session.clear()
                    return jsonify({"error": "Session expired"}), 401
            session['last_activity'] = datetime.utcnow().isoformat()
            if role:
                user_role = session.get('role')
                if isinstance(role, list):
                    if user_role not in role:
                        return jsonify({"error": "Forbidden"}), 403
                else:
                    if user_role != role:
                        return jsonify({"error": "Forbidden"}), 403
            return f(*args, **kwargs)
        return wrapper
    return decorator

def row_to_dict(row):
    if row is None:
        return None
    return {key: row[key] for key in row.keys()}

# ========== AUTH ROUTES ==========

@app.route('/api/auth/register', methods=['POST'])
def register():
    data = sanitize_dict(request.json or {})
    required = ['username', 'email', 'password', 'first_name', 'last_name', 'id_number', 'role']
    for field in required:
        if not data.get(field):
            return jsonify({"error": f"Field {field} is required"}), 400

    username = data['username']
    email = data['email']
    password = data['password']
    first_name = data['first_name']
    last_name = data['last_name']
    id_number = data['id_number']
    role = data['role']

    if role not in ['customer', 'flight_manager', 'system_admin']:
        return jsonify({"error": "Invalid role"}), 400

    if 'user_id' not in session and role != 'customer':
        return jsonify({"error": "Only customer self-registration is allowed"}), 403

    if 'user_id' in session:
        if session.get('role') != 'system_admin' and role != 'customer':
            return jsonify({"error": "Only system admin can create non-customer users"}), 403
    else:
        if role != 'customer':
            return jsonify({"error": "Only customer self-registration is allowed"}), 403

    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute("SELECT id FROM users WHERE username = ? OR id_number = ?", (username, id_number))
        if cur.fetchone():
            return jsonify({"error": "Username or ID number already exists"}), 400

        cur.execute(
            "INSERT INTO users (username, email, password_hash, first_name, last_name, id_number, role, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (username, email, hash_password(password), first_name, last_name, id_number, role, 1)
        )
        user_id = cur.lastrowid

        if role == 'customer':
            vat = data.get('vat_number', '').strip()
            address = data.get('address', '').strip()
            if not vat or not address:
                return jsonify({"error": "VAT number and address are required for customers"}), 400
            cur.execute("INSERT INTO customers (user_id, vat_number, address) VALUES (?, ?, ?)", (user_id, vat, address))
        else:
            emp_code = data.get('employee_code', '').strip()
            if not emp_code:
                return jsonify({"error": "Employee code is required"}), 400
            cur.execute("INSERT INTO employees (user_id, employee_code) VALUES (?, ?)", (user_id, emp_code))

        conn.commit()
        return jsonify({"message": "User registered successfully", "user_id": user_id}), 201
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()

@app.route('/api/auth/login', methods=['POST'])
def login():
    data = sanitize_dict(request.json or {})
    username = data.get('username', '')
    password = data.get('password', '')

    if not username or not password:
        return jsonify({"error": "Username and password are required"}), 400

    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM users WHERE username = ? AND is_active = 1", (username,))
        user = cur.fetchone()
        if not user or not check_password(password, user['password_hash']):
            return jsonify({"error": "Invalid credentials"}), 401

        session.permanent = True
        session['user_id'] = user['id']
        session['username'] = user['username']
        session['role'] = user['role']
        session['first_name'] = user['first_name']
        session['last_name'] = user['last_name']
        session['last_activity'] = datetime.utcnow().isoformat()

        return jsonify({
            "message": "Login successful",
            "user": {
                "id": user['id'],
                "username": user['username'],
                "email": user['email'],
                "first_name": user['first_name'],
                "last_name": user['last_name'],
                "role": user['role']
            }
        })
    finally:
        conn.close()

@app.route('/api/auth/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({"message": "Logged out"})

@app.route('/api/auth/me', methods=['GET'])
def me():
    if 'user_id' not in session:
        return jsonify({"user": None})
    return jsonify({
        "user": {
            "id": session['user_id'],
            "username": session['username'],
            "role": session['role'],
            "first_name": session['first_name'],
            "last_name": session['last_name']
        }
    })

# ========== USER ROUTES ==========

@app.route('/api/users', methods=['GET'])
@login_required(role='system_admin')
def get_users():
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute("SELECT id, username, email, first_name, last_name, id_number, role, is_active, created_at, updated_at FROM users ORDER BY id DESC")
        users = [row_to_dict(r) for r in cur.fetchall()]
        for u in users:
            if u['role'] == 'customer':
                cur.execute("SELECT vat_number, address FROM customers WHERE user_id = ?", (u['id'],))
                extra = cur.fetchone()
                if extra:
                    u['vat_number'] = extra['vat_number']
                    u['address'] = extra['address']
            else:
                cur.execute("SELECT employee_code FROM employees WHERE user_id = ?", (u['id'],))
                extra = cur.fetchone()
                if extra:
                    u['employee_code'] = extra['employee_code']
        return jsonify({"users": users})
    finally:
        conn.close()

@app.route('/api/users/<int:user_id>', methods=['GET'])
@login_required()
def get_user(user_id):
    if session.get('role') != 'system_admin' and session.get('user_id') != user_id:
        return jsonify({"error": "Forbidden"}), 403

    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute("SELECT id, username, email, first_name, last_name, id_number, role, is_active, created_at, updated_at FROM users WHERE id = ?", (user_id,))
        user = cur.fetchone()
        if not user:
            return jsonify({"error": "User not found"}), 404
        user = row_to_dict(user)
        if user['role'] == 'customer':
            cur.execute("SELECT vat_number, address FROM customers WHERE user_id = ?", (user_id,))
            extra = cur.fetchone()
            if extra:
                user['vat_number'] = extra['vat_number']
                user['address'] = extra['address']
        else:
            cur.execute("SELECT employee_code FROM employees WHERE user_id = ?", (user_id,))
            extra = cur.fetchone()
            if extra:
                user['employee_code'] = extra['employee_code']
        return jsonify({"user": user})
    finally:
        conn.close()

@app.route('/api/users/<int:user_id>', methods=['PUT'])
@login_required()
def update_user(user_id):
    if session.get('role') != 'system_admin' and session.get('user_id') != user_id:
        return jsonify({"error": "Forbidden"}), 403

    data = sanitize_dict(request.json or {})
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute("SELECT role FROM users WHERE id = ?", (user_id,))
        user = cur.fetchone()
        if not user:
            return jsonify({"error": "User not found"}), 404

        allowed_fields = ['email', 'first_name', 'last_name']
        updates = []
        values = []
        for field in allowed_fields:
            if field in data and data[field]:
                updates.append(f"{field} = ?")
                values.append(data[field])

        if session.get('role') == 'system_admin':
            if 'is_active' in data:
                updates.append("is_active = ?")
                values.append(1 if data['is_active'] else 0)
            if 'password' in data and data['password']:
                updates.append("password_hash = ?")
                values.append(hash_password(data['password']))

        if updates:
            values.append(user_id)
            cur.execute(f"UPDATE users SET {', '.join(updates)} WHERE id = ?", tuple(values))

        if user['role'] == 'customer':
            if 'vat_number' in data or 'address' in data:
                cur.execute("SELECT user_id FROM customers WHERE user_id = ?", (user_id,))
                exists = cur.fetchone()
                vat = data.get('vat_number', '').strip()
                address = data.get('address', '').strip()
                if exists:
                    if vat:
                        cur.execute("UPDATE customers SET vat_number = ? WHERE user_id = ?", (vat, user_id))
                    if address:
                        cur.execute("UPDATE customers SET address = ? WHERE user_id = ?", (address, user_id))
                else:
                    if vat and address:
                        cur.execute("INSERT INTO customers (user_id, vat_number, address) VALUES (?, ?, ?)", (user_id, vat, address))
        else:
            if 'employee_code' in data and data['employee_code']:
                cur.execute("UPDATE employees SET employee_code = ? WHERE user_id = ?", (data['employee_code'], user_id))

        conn.commit()
        return jsonify({"message": "User updated successfully"})
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()

@app.route('/api/users/<int:user_id>', methods=['DELETE'])
@login_required()
def delete_user(user_id):
    if session.get('role') != 'system_admin' and session.get('user_id') != user_id:
        return jsonify({"error": "Forbidden"}), 403

    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute("DELETE FROM reservations WHERE customer_id = ?", (user_id,))
        cur.execute("DELETE FROM users WHERE id = ?", (user_id,))
        conn.commit()
        if session.get('user_id') == user_id:
            session.clear()
        return jsonify({"message": "User deleted successfully"})
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()

@app.route('/api/users/search', methods=['GET'])
@login_required(role='system_admin')
def search_users():
    q = request.args.get('q', '').strip()
    conn = get_db()
    try:
        cur = conn.cursor()
        if q:
            pattern = f"%{q}%"
            cur.execute(
                "SELECT id, username, email, first_name, last_name, id_number, role, is_active FROM users WHERE username LIKE ? OR last_name LIKE ? OR id_number LIKE ? ORDER BY id DESC",
                (pattern, pattern, pattern)
            )
        else:
            cur.execute("SELECT id, username, email, first_name, last_name, id_number, role, is_active FROM users ORDER BY id DESC")
        users = [row_to_dict(r) for r in cur.fetchall()]
        return jsonify({"users": users})
    finally:
        conn.close()

@app.route('/api/users/import', methods=['POST'])
@login_required(role='system_admin')
def import_users():
    if 'file' not in request.files:
        return jsonify({"error": "No file provided"}), 400
    file = request.files['file']
    if file.filename == '':
        return jsonify({"error": "No file selected"}), 400

    try:
        if file.filename.endswith('.csv'):
            df = pd.read_csv(file)
        elif file.filename.endswith(('.xlsx', '.xls')):
            df = pd.read_excel(file)
        else:
            return jsonify({"error": "Unsupported file format"}), 400
    except Exception as e:
        return jsonify({"error": f"Could not parse file: {str(e)}"}), 400

    required_cols = ['username', 'email', 'password', 'first_name', 'last_name', 'id_number', 'role']
    for col in required_cols:
        if col not in df.columns:
            return jsonify({"error": f"Missing required column: {col}"}), 400

    imported = 0
    skipped = 0
    conn = get_db()
    try:
        cur = conn.cursor()
        for _, row in df.iterrows():
            username = str(row['username']).strip()
            email = str(row['email']).strip()
            password = str(row['password']).strip()
            first_name = str(row['first_name']).strip()
            last_name = str(row['last_name']).strip()
            id_number = str(row['id_number']).strip()
            role = str(row['role']).strip()

            if not all([username, email, password, first_name, last_name, id_number, role]):
                skipped += 1
                continue
            if role not in ['customer', 'flight_manager', 'system_admin']:
                skipped += 1
                continue

            cur.execute("SELECT id FROM users WHERE username = ? OR id_number = ?", (username, id_number))
            if cur.fetchone():
                skipped += 1
                continue

            cur.execute(
                "INSERT INTO users (username, email, password_hash, first_name, last_name, id_number, role, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (username, email, hash_password(password), first_name, last_name, id_number, role, 1)
            )
            user_id = cur.lastrowid

            if role == 'customer':
                vat = str(row.get('vat_number', '')).strip()
                address = str(row.get('address', '')).strip()
                if vat and address:
                    cur.execute("INSERT INTO customers (user_id, vat_number, address) VALUES (?, ?, ?)", (user_id, vat, address))
                else:
                    skipped += 1
                    continue
            else:
                emp_code = str(row.get('employee_code', '')).strip()
                if emp_code:
                    cur.execute("INSERT INTO employees (user_id, employee_code) VALUES (?, ?)", (user_id, emp_code))
                else:
                    skipped += 1
                    continue
            imported += 1
        conn.commit()
        return jsonify({"message": f"Imported {imported} users, skipped {skipped}"})
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()

# ========== FLIGHT ROUTES ==========

@app.route('/api/flights', methods=['GET'])
@login_required()
def get_flights():
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM flights ORDER BY flight_date DESC, flight_time DESC")
        flights = [row_to_dict(r) for r in cur.fetchall()]
        for f in flights:
            cur.execute(
                "SELECT COUNT(*) as occupied FROM reservations WHERE flight_id = ? AND status != 'CANCELLED' AND seat_row IS NOT NULL",
                (f['id'],)
            )
            occupied = cur.fetchone()['occupied']
            f['occupied_seats'] = occupied
            f['available_seats'] = f['total_seats'] - occupied
        return jsonify({"flights": flights})
    finally:
        conn.close()

@app.route('/api/flights/<int:flight_id>', methods=['GET'])
@login_required()
def get_flight(flight_id):
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM flights WHERE id = ?", (flight_id,))
        flight = cur.fetchone()
        if not flight:
            return jsonify({"error": "Flight not found"}), 404
        return jsonify({"flight": row_to_dict(flight)})
    finally:
        conn.close()

@app.route('/api/flights', methods=['POST'])
@login_required(role='flight_manager')
def create_flight():
    data = sanitize_dict(request.json or {})
    required = ['flight_number', 'aircraft', 'flight_date', 'flight_time', 'total_seats', 'num_rows', 'seats_per_row', 'business_rows']
    for field in required:
        if data.get(field) is None:
            return jsonify({"error": f"Field {field} is required"}), 400

    if int(data['business_rows']) > int(data['num_rows']):
        return jsonify({"error": "Business rows cannot exceed total rows"}), 400
    if int(data['num_rows']) * int(data['seats_per_row']) != int(data['total_seats']):
        return jsonify({"error": "Total seats must equal rows * seats_per_row"}), 400

    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute("SELECT id FROM flights WHERE flight_number = ?", (data['flight_number'],))
        if cur.fetchone():
            return jsonify({"error": "Flight number already exists"}), 400

        cur.execute(
            "INSERT INTO flights (flight_number, aircraft, flight_date, flight_time, total_seats, num_rows, seats_per_row, business_rows, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (data['flight_number'], data['aircraft'], data['flight_date'], data['flight_time'], int(data['total_seats']), int(data['num_rows']), int(data['seats_per_row']), int(data['business_rows']), 'CREATED')
        )
        flight_id = cur.lastrowid
        conn.commit()
        return jsonify({"message": "Flight created", "flight_id": flight_id}), 201
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()

@app.route('/api/flights/<int:flight_id>', methods=['PUT'])
@login_required(role='flight_manager')
def update_flight(flight_id):
    data = sanitize_dict(request.json or {})
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM flights WHERE id = ?", (flight_id,))
        flight = cur.fetchone()
        if not flight:
            return jsonify({"error": "Flight not found"}), 404

        current_status = flight['status']
        new_status = data.get('status', current_status)
        valid_transitions = {
            'CREATED': ['STAFFED', 'CANCELLED'],
            'STAFFED': ['COMPLETED', 'CANCELLED'],
            'COMPLETED': [],
            'CANCELLED': []
        }
        if new_status != current_status:
            if new_status not in valid_transitions.get(current_status, []):
                return jsonify({"error": f"Invalid state transition from {current_status} to {new_status}"}), 400

        if new_status == 'CANCELLED' and current_status != 'CANCELLED':
            cur.execute("UPDATE reservations SET status = 'CANCELLED' WHERE flight_id = ? AND status != 'CANCELLED'", (flight_id,))

        if new_status == 'COMPLETED' and current_status != 'COMPLETED':
            cur.execute("SELECT * FROM reservations WHERE flight_id = ? AND status != 'CANCELLED'", (flight_id,))
            reservations = [row_to_dict(r) for r in cur.fetchall()]
            for r in reservations:
                if r['seat_row'] is None and r['type'] != 'ECONOMY':
                    assigned = False
                    for row in range(1, flight['num_rows'] + 1):
                        is_business = row <= flight['business_rows']
                        if r['type'] == 'NORMAL' and is_business:
                            continue
                        for col in range(1, flight['seats_per_row'] + 1):
                            cur.execute("SELECT id FROM reservations WHERE flight_id = ? AND seat_row = ? AND seat_column = ? AND status != 'CANCELLED'", (flight_id, row, col))
                            if not cur.fetchone():
                                cur.execute("UPDATE reservations SET seat_row = ?, seat_column = ? WHERE id = ?", (row, col, r['id']))
                                assigned = True
                                break
                        if assigned:
                            break
                cur.execute("UPDATE reservations SET status = 'COMPLETED' WHERE id = ?", (r['id'],))

        allowed = ['aircraft', 'flight_date', 'flight_time']
        updates = []
        values = []
        for field in allowed:
            if field in data and data[field]:
                updates.append(f"{field} = ?")
                values.append(data[field])
        if new_status != current_status:
            updates.append("status = ?")
            values.append(new_status)
        if updates:
            values.append(flight_id)
            cur.execute(f"UPDATE flights SET {', '.join(updates)} WHERE id = ?", tuple(values))

        conn.commit()
        return jsonify({"message": "Flight updated successfully"})
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()

@app.route('/api/flights/<int:flight_id>', methods=['DELETE'])
@login_required(role='flight_manager')
def delete_flight(flight_id):
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute("DELETE FROM flights WHERE id = ?", (flight_id,))
        conn.commit()
        return jsonify({"message": "Flight deleted successfully"})
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()

@app.route('/api/flights/search', methods=['GET'])
@login_required()
def search_flights():
    q = request.args.get('q', '').strip()
    conn = get_db()
    try:
        cur = conn.cursor()
        if q:
            pattern = f"%{q}%"
            cur.execute(
                "SELECT * FROM flights WHERE flight_number LIKE ? OR aircraft LIKE ? OR flight_date LIKE ? ORDER BY flight_date DESC, flight_time DESC",
                (pattern, pattern, pattern)
            )
        else:
            cur.execute("SELECT * FROM flights ORDER BY flight_date DESC, flight_time DESC")
        flights = [row_to_dict(r) for r in cur.fetchall()]
        return jsonify({"flights": flights})
    finally:
        conn.close()

@app.route('/api/flights/import', methods=['POST'])
@login_required(role='flight_manager')
def import_flights():
    if 'file' not in request.files:
        return jsonify({"error": "No file provided"}), 400
    file = request.files['file']
    if file.filename == '':
        return jsonify({"error": "No file selected"}), 400

    try:
        if file.filename.endswith('.csv'):
            df = pd.read_csv(file)
        elif file.filename.endswith(('.xlsx', '.xls')):
            df = pd.read_excel(file)
        else:
            return jsonify({"error": "Unsupported file format"}), 400
    except Exception as e:
        return jsonify({"error": f"Could not parse file: {str(e)}"}), 400

    required_cols = ['flight_number', 'aircraft', 'flight_date', 'flight_time', 'total_seats', 'num_rows', 'seats_per_row', 'business_rows']
    for col in required_cols:
        if col not in df.columns:
            return jsonify({"error": f"Missing required column: {col}"}), 400

    imported = 0
    skipped = 0
    conn = get_db()
    try:
        cur = conn.cursor()
        for _, row in df.iterrows():
            flight_number = str(row['flight_number']).strip()
            aircraft = str(row['aircraft']).strip()
            flight_date = str(row['flight_date']).strip()
            flight_time = str(row['flight_time']).strip()
            try:
                total_seats = int(row['total_seats'])
                num_rows = int(row['num_rows'])
                seats_per_row = int(row['seats_per_row'])
                business_rows = int(row['business_rows'])
            except (ValueError, TypeError):
                skipped += 1
                continue

            if not all([flight_number, aircraft, flight_date, flight_time]):
                skipped += 1
                continue
            if business_rows > num_rows or num_rows * seats_per_row != total_seats:
                skipped += 1
                continue

            cur.execute("SELECT id FROM flights WHERE flight_number = ?", (flight_number,))
            if cur.fetchone():
                skipped += 1
                continue

            cur.execute(
                "INSERT INTO flights (flight_number, aircraft, flight_date, flight_time, total_seats, num_rows, seats_per_row, business_rows, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (flight_number, aircraft, flight_date, flight_time, total_seats, num_rows, seats_per_row, business_rows, 'CREATED')
            )
            imported += 1
        conn.commit()
        return jsonify({"message": f"Imported {imported} flights, skipped {skipped}"})
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()

# ========== SEAT / RESERVATION ROUTES ==========

@app.route('/api/flights/<int:flight_id>/seats', methods=['GET'])
@login_required()
def get_seats(flight_id):
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM flights WHERE id = ?", (flight_id,))
        flight = cur.fetchone()
        if not flight:
            return jsonify({"error": "Flight not found"}), 404

        cur.execute(
            "SELECT seat_row, seat_column, customer_id, type, status FROM reservations WHERE flight_id = ? AND seat_row IS NOT NULL AND seat_column IS NOT NULL AND status != 'CANCELLED'",
            (flight_id,)
        )
        occupied = [row_to_dict(r) for r in cur.fetchall()]

        seat_map = []
        for row in range(1, flight['num_rows'] + 1):
            is_business = row <= flight['business_rows']
            row_seats = []
            for col in range(1, flight['seats_per_row'] + 1):
                occ = next((o for o in occupied if o['seat_row'] == row and o['seat_column'] == col), None)
                row_seats.append({
                    "row": row,
                    "column": col,
                    "is_business": is_business,
                    "occupied": occ is not None,
                    "customer_id": occ['customer_id'] if occ else None,
                    "type": occ['type'] if occ else None
                })
            seat_map.append({"row": row, "is_business": is_business, "seats": row_seats})

        return jsonify({"flight": row_to_dict(flight), "seat_map": seat_map})
    finally:
        conn.close()

@app.route('/api/reservations', methods=['GET'])
@login_required()
def get_reservations():
    conn = get_db()
    try:
        cur = conn.cursor()
        user_role = session.get('role')
        user_id = session.get('user_id')

        if user_role == 'customer':
            cur.execute(
                """SELECT r.*, f.flight_number, f.aircraft, f.flight_date, f.flight_time, f.status as flight_status, u.first_name, u.last_name
                   FROM reservations r
                   JOIN flights f ON r.flight_id = f.id
                   JOIN users u ON r.customer_id = u.id
                   WHERE r.customer_id = ? ORDER BY r.reservation_date DESC""", (user_id,)
            )
        else:
            cur.execute(
                """SELECT r.*, f.flight_number, f.aircraft, f.flight_date, f.flight_time, f.status as flight_status, u.first_name, u.last_name
                   FROM reservations r
                   JOIN flights f ON r.flight_id = f.id
                   JOIN users u ON r.customer_id = u.id
                   ORDER BY r.reservation_date DESC"""
            )
        reservations = [row_to_dict(r) for r in cur.fetchall()]
        return jsonify({"reservations": reservations})
    finally:
        conn.close()

@app.route('/api/reservations/search', methods=['GET'])
@login_required()
def search_reservations():
    conn = get_db()
    try:
        cur = conn.cursor()
        user_role = session.get('role')
        user_id = session.get('user_id')

        date_from = request.args.get('date_from', '').strip()
        date_to = request.args.get('date_to', '').strip()
        last_name = request.args.get('last_name', '').strip()
        id_number = request.args.get('id_number', '').strip()
        flight_number = request.args.get('flight_number', '').strip()
        res_status = request.args.get('status', '').strip()

        conditions = []
        params = []

        if user_role == 'customer':
            conditions.append("r.customer_id = ?")
            params.append(user_id)
        else:
            if not any([date_from, date_to, last_name, id_number, flight_number, res_status]):
                conditions.append("f.status NOT IN ('COMPLETED', 'CANCELLED')")

        if date_from:
            conditions.append("f.flight_date >= ?")
            params.append(date_from)
        if date_to:
            conditions.append("f.flight_date <= ?")
            params.append(date_to)
        if last_name:
            conditions.append("u.last_name LIKE ?")
            params.append(f"%{last_name}%")
        if id_number:
            conditions.append("(u.id_number = ? OR EXISTS (SELECT 1 FROM customers c WHERE c.user_id = u.id AND c.vat_number = ?))")
            params.extend([id_number, id_number])
        if flight_number:
            conditions.append("f.flight_number LIKE ?")
            params.append(f"%{flight_number}%")
        if res_status:
            conditions.append("r.status = ?")
            params.append(res_status)

        where_clause = " AND ".join(conditions) if conditions else "1=1"
        cur.execute(
            f"""SELECT r.*, f.flight_number, f.aircraft, f.flight_date, f.flight_time, f.status as flight_status, u.first_name, u.last_name
                FROM reservations r
                JOIN flights f ON r.flight_id = f.id
                JOIN users u ON r.customer_id = u.id
                WHERE {where_clause}
                ORDER BY r.reservation_date DESC""",
            tuple(params)
        )
        reservations = [row_to_dict(r) for r in cur.fetchall()]
        return jsonify({"reservations": reservations})
    finally:
        conn.close()

@app.route('/api/reservations', methods=['POST'])
@login_required(role=['customer', 'flight_manager'])
def create_reservation():
    data = sanitize_dict(request.json or {})
    customer_id = data.get('customer_id')
    flight_id = data.get('flight_id')
    res_type = data.get('type')

    if not flight_id or not res_type:
        return jsonify({"error": "Flight ID and type are required"}), 400
    if res_type not in ['BUSINESS', 'NORMAL', 'ECONOMY']:
        return jsonify({"error": "Invalid reservation type"}), 400

    if session.get('role') == 'flight_manager':
        if not customer_id:
            return jsonify({"error": "Customer ID is required"}), 400
    else:
        customer_id = session.get('user_id')

    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM flights WHERE id = ?", (flight_id,))
        flight = cur.fetchone()
        if not flight:
            return jsonify({"error": "Flight not found"}), 404
        if flight['status'] not in ['CREATED', 'STAFFED']:
            return jsonify({"error": "Cannot book on this flight (invalid status)"}), 400

        cur.execute("SELECT id FROM reservations WHERE customer_id = ? AND flight_id = ? AND status != 'CANCELLED'", (customer_id, flight_id))
        if cur.fetchone():
            return jsonify({"error": "Customer already has a reservation on this flight"}), 400

        cur.execute(
            "INSERT INTO reservations (customer_id, flight_id, type, status) VALUES (?, ?, ?, ?)",
            (customer_id, flight_id, res_type, 'CREATED')
        )
        res_id = cur.lastrowid
        conn.commit()
        return jsonify({"message": "Reservation created", "reservation_id": res_id}), 201
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()

@app.route('/api/reservations/<int:res_id>', methods=['PUT'])
@login_required(role='flight_manager')
def update_reservation(res_id):
    data = sanitize_dict(request.json or {})
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute(
            "SELECT r.*, f.status as flight_status FROM reservations r JOIN flights f ON r.flight_id = f.id WHERE r.id = ?",
            (res_id,)
        )
        res = cur.fetchone()
        if not res:
            return jsonify({"error": "Reservation not found"}), 404
        if res['flight_status'] == 'STAFFED':
            return jsonify({"error": "Cannot modify reservation (flight is staffed)"}), 400
        if res['status'] in ['COMPLETED', 'CANCELLED']:
            return jsonify({"error": "Cannot modify completed or cancelled reservation"}), 400

        if 'type' in data and data['type'] in ['BUSINESS', 'NORMAL', 'ECONOMY']:
            cur.execute("UPDATE reservations SET type = ? WHERE id = ?", (data['type'], res_id))
        conn.commit()
        return jsonify({"message": "Reservation updated"})
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()

@app.route('/api/reservations/<int:res_id>', methods=['DELETE'])
@login_required()
def cancel_reservation(res_id):
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute(
            "SELECT r.*, f.status as flight_status FROM reservations r JOIN flights f ON r.flight_id = f.id WHERE r.id = ?",
            (res_id,)
        )
        res = cur.fetchone()
        if not res:
            return jsonify({"error": "Reservation not found"}), 404

        if session.get('role') == 'customer' and res['customer_id'] != session.get('user_id'):
            return jsonify({"error": "Forbidden"}), 403

        if res['flight_status'] in ['COMPLETED', 'CANCELLED']:
            return jsonify({"error": "Cannot cancel reservation (flight is in final state)"}), 400
        if res['status'] == 'CANCELLED':
            return jsonify({"error": "Reservation already cancelled"}), 400

        cur.execute("UPDATE reservations SET status = 'CANCELLED', seat_row = NULL, seat_column = NULL WHERE id = ?", (res_id,))
        conn.commit()
        return jsonify({"message": "Reservation cancelled"})
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()

@app.route('/api/reservations/<int:res_id>/seat', methods=['POST'])
@login_required(role='customer')
def book_seat(res_id):
    data = sanitize_dict(request.json or {})
    row = data.get('row')
    col = data.get('column')
    if row is None or col is None:
        return jsonify({"error": "Row and column are required"}), 400

    row = int(row)
    col = int(col)

    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute(
            "SELECT r.*, f.num_rows, f.seats_per_row, f.business_rows, f.status as flight_status FROM reservations r JOIN flights f ON r.flight_id = f.id WHERE r.id = ?",
            (res_id,)
        )
        res = cur.fetchone()
        if not res:
            return jsonify({"error": "Reservation not found"}), 404
        if res['customer_id'] != session.get('user_id'):
            return jsonify({"error": "Forbidden"}), 403
        if res['status'] == 'CANCELLED':
            return jsonify({"error": "Cannot book seat for cancelled reservation"}), 400
        if res['flight_status'] != 'STAFFED':
            return jsonify({"error": "Seats can only be booked on staffed flights"}), 400
        if res['type'] == 'ECONOMY':
            return jsonify({"error": "Economy reservations do not include seat selection"}), 400

        is_business_row = row <= res['business_rows']
        if res['type'] == 'NORMAL' and is_business_row:
            return jsonify({"error": "Normal reservations cannot select business class seats"}), 400
        if row < 1 or row > res['num_rows'] or col < 1 or col > res['seats_per_row']:
            return jsonify({"error": "Invalid seat coordinates"}), 400

        cur.execute(
            "SELECT id FROM reservations WHERE flight_id = ? AND seat_row = ? AND seat_column = ? AND status != 'CANCELLED'",
            (res['flight_id'], row, col)
        )
        if cur.fetchone():
            return jsonify({"error": "Seat is already occupied"}), 400

        if res['seat_row'] is not None and res['seat_column'] is not None:
            cur.execute("UPDATE reservations SET seat_row = NULL, seat_column = NULL WHERE id = ?", (res_id,))

        cur.execute("UPDATE reservations SET seat_row = ?, seat_column = ? WHERE id = ?", (row, col, res_id))
        conn.commit()
        return jsonify({"message": "Seat booked successfully"})
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()

@app.route('/api/reservations/<int:res_id>/seat', methods=['DELETE'])
@login_required(role='customer')
def release_seat(res_id):
    conn = get_db()
    try:
        cur = conn.cursor()
        cur.execute("SELECT * FROM reservations WHERE id = ?", (res_id,))
        res = cur.fetchone()
        if not res:
            return jsonify({"error": "Reservation not found"}), 404
        if res['customer_id'] != session.get('user_id'):
            return jsonify({"error": "Forbidden"}), 403
        if res['type'] == 'ECONOMY':
            return jsonify({"error": "Economy reservations do not have seats"}), 400
        if res['seat_row'] is None:
            return jsonify({"error": "No seat is currently booked"}), 400

        cur.execute("UPDATE reservations SET seat_row = NULL, seat_column = NULL WHERE id = ?", (res_id,))
        conn.commit()
        return jsonify({"message": "Seat released successfully"})
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        conn.close()

# ========== INIT / HEALTH ==========

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({"status": "ok"})

@app.route('/api/init', methods=['POST'])
def init_database():
    try:
        init_db()
        run_seed()
        return jsonify({"message": "Database initialized"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# Serve frontend
def serve_static(path):
    if path != "" and os.path.exists(os.path.join(app.static_folder, path)):
        return send_from_directory(app.static_folder, path)
    return send_from_directory(app.static_folder, 'index.html')

# Register catch-all routes after all API routes
for rule in list(app.url_map.iter_rules()):
    if rule.rule.startswith('/api') or rule.rule == '/static/<path:filename>':
        continue

@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def catch_all(path):
    if path.startswith('api/'):
        return jsonify({"error": "Not found"}), 404
    return serve_static(path)

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
