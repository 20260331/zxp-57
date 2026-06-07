import initSqlJs, { Database, SqlJsStatic } from 'sql.js';
import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';

let db: Database;
let SQL: SqlJsStatic;

const dbPath = path.join(__dirname, '..', 'equipment.db');

async function saveDb() {
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(dbPath, buffer);
}

export async function initDatabase() {
  SQL = await initSqlJs();

  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      department TEXT,
      role TEXT NOT NULL DEFAULT 'user',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS equipment (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      model TEXT,
      serial_number TEXT UNIQUE,
      status TEXT NOT NULL DEFAULT 'available',
      description TEXT,
      location TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS borrow_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      equipment_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      purpose TEXT NOT NULL,
      expected_return_date DATE NOT NULL,
      actual_return_date DATE,
      status TEXT NOT NULL DEFAULT 'pending',
      approved_by INTEGER,
      approved_at DATETIME,
      borrowed_at DATETIME,
      returned_at DATETIME,
      remarks TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (equipment_id) REFERENCES equipment(id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (approved_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS renewal_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      borrow_record_id INTEGER NOT NULL,
      equipment_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      original_expected_return_date DATE NOT NULL,
      new_expected_return_date DATE NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      approved_by INTEGER,
      approved_at DATETIME,
      remarks TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (borrow_record_id) REFERENCES borrow_records(id),
      FOREIGN KEY (equipment_id) REFERENCES equipment(id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (approved_by) REFERENCES users(id)
    );
  `);

  initDefaultData();
  saveDb();
}

function initDefaultData() {
  const userCount = db.exec('SELECT COUNT(*) as count FROM users')[0].values[0][0] as number;
  if (userCount === 0) {
    const hashedAdminPwd = bcrypt.hashSync('admin123', 10);
    const hashedUserPwd = bcrypt.hashSync('user123', 10);

    db.run(
      'INSERT INTO users (username, password, name, department, role) VALUES (?, ?, ?, ?, ?)',
      ['admin', hashedAdminPwd, '系统管理员', '信息中心', 'admin']
    );
    db.run(
      'INSERT INTO users (username, password, name, department, role) VALUES (?, ?, ?, ?, ?)',
      ['zhangsan', hashedUserPwd, '张三', '研发部', 'user']
    );
    db.run(
      'INSERT INTO users (username, password, name, department, role) VALUES (?, ?, ?, ?, ?)',
      ['lisi', hashedUserPwd, '李四', '市场部', 'user']
    );
  }

  const equipCount = db.exec('SELECT COUNT(*) as count FROM equipment')[0].values[0][0] as number;
  if (equipCount === 0) {
    db.run(
      'INSERT INTO equipment (name, category, model, serial_number, description, location) VALUES (?, ?, ?, ?, ?, ?)',
      ['ThinkPad X1 Carbon', '笔记本电脑', 'X1 Gen 11', 'NB-2024-001', '14寸商务笔记本，i7/16G/512G', '3楼设备柜']
    );
    db.run(
      'INSERT INTO equipment (name, category, model, serial_number, description, location) VALUES (?, ?, ?, ?, ?, ?)',
      ['MacBook Pro', '笔记本电脑', 'M3 Pro 14', 'NB-2024-002', '14寸苹果笔记本，18G/512G', '3楼设备柜']
    );
    db.run(
      'INSERT INTO equipment (name, category, model, serial_number, description, location) VALUES (?, ?, ?, ?, ?, ?)',
      ['Epson投影仪', '投影仪', 'CB-FH52', 'PJ-2024-001', '1080P高清投影仪，4000流明', '会议室A']
    );
    db.run(
      'INSERT INTO equipment (name, category, model, serial_number, description, location) VALUES (?, ?, ?, ?, ?, ?)',
      ['便携投影仪', '投影仪', '极米H6', 'PJ-2024-002', '4K智能便携投影', '3楼设备柜']
    );
    db.run(
      'INSERT INTO equipment (name, category, model, serial_number, description, location) VALUES (?, ?, ?, ?, ?, ?)',
      ['会议摄像头', '视频设备', '罗技CC4000e', 'VC-2024-001', '4K高清会议摄像头', '会议室B']
    );
    db.run(
      'INSERT INTO equipment (name, category, model, serial_number, description, location) VALUES (?, ?, ?, ?, ?, ?)',
      ['无线麦克风套装', '音频设备', '舒尔BLX288', 'AU-2024-001', '一拖二无线手持麦克风', '3楼设备柜']
    );
  }
}

function rowsToObjects(columns: string[], values: any[][]): any[] {
  return values.map(row => {
    const obj: any = {};
    columns.forEach((col, i) => {
      obj[col] = row[i];
    });
    return obj;
  });
}

export function query(sql: string, params: any[] = []): any[] {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const result: any[] = [];
  while (stmt.step()) {
    result.push(stmt.getAsObject());
  }
  stmt.free();
  return result;
}

export function run(sql: string, params: any[] = []): { changes: number; lastInsertRowid: number } {
  db.run(sql, params);
  saveDb();
  const info = query('SELECT changes() as changes, last_insert_rowid() as lastId')[0];
  return { changes: info.changes, lastInsertRowid: info.lastId };
}

export function getOne(sql: string, params: any[] = []): any | undefined {
  const result = query(sql, params);
  return result[0];
}

export default {
  init: initDatabase,
  query,
  run,
  get: getOne,
};
