import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 业务数据库路径（与聊天数据库分开）
const dbPath = path.join(__dirname, '..', 'data', 'business.db');

// 确保 data 目录存在
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// 创建只读连接供查询使用
let db: Database.Database | null = null;

function getDbInstance(): Database.Database {
  if (!db) {
    db = new Database(dbPath, { readonly: true });
    db.pragma('journal_mode = WAL');
  }
  return db;
}

/**
 * 初始化业务数据库——创建表并填充演示数据
 * 使用可写连接初始化，之后查询使用只读连接
 */
export function initBusinessDatabase(): void {
  // 如果数据库已存在，跳过初始化
  if (fs.existsSync(dbPath)) {
    console.log('[BusinessDB] 数据库已存在，跳过初始化');
    return;
  }

  console.log('[BusinessDB] 正在初始化业务数据库...');
  const initDb = new Database(dbPath);
  initDb.pragma('journal_mode = WAL');

  // 启用外键
  initDb.pragma('foreign_keys = ON');

  initDb.exec(`
    -- 部门表
    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      manager TEXT,
      budget REAL,
      location TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- 员工表
    CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      department_id INTEGER,
      position TEXT,
      salary REAL,
      hire_date TEXT,
      status TEXT DEFAULT '在职',
      phone TEXT,
      FOREIGN KEY (department_id) REFERENCES departments(id)
    );

    -- 产品表
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT,
      price REAL,
      cost REAL,
      stock INTEGER DEFAULT 0,
      status TEXT DEFAULT '在售',
      supplier TEXT,
      supplier_id INTEGER,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- 客户表
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      contact TEXT,
      email TEXT,
      phone TEXT,
      address TEXT,
      level TEXT DEFAULT '普通',
      industry TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    -- 供应商表
    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      contact TEXT,
      phone TEXT,
      city TEXT,
      category TEXT,
      cooperation_start TEXT,
      rating INTEGER DEFAULT 3,
      status TEXT DEFAULT '合作中'
    );

    -- 客户合同表
    CREATE TABLE IF NOT EXISTS contracts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      contract_no TEXT NOT NULL,
      amount REAL,
      start_date TEXT,
      end_date TEXT,
      status TEXT DEFAULT '执行中',
      sign_employee_id INTEGER,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (customer_id) REFERENCES customers(id),
      FOREIGN KEY (sign_employee_id) REFERENCES employees(id)
    );

    -- 订单表
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER,
      employee_id INTEGER,
      order_date TEXT,
      total_amount REAL,
      status TEXT DEFAULT '待处理',
      payment_method TEXT,
      note TEXT,
      FOREIGN KEY (customer_id) REFERENCES customers(id),
      FOREIGN KEY (employee_id) REFERENCES employees(id)
    );

    -- 订单明细表
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER,
      product_id INTEGER,
      quantity INTEGER,
      unit_price REAL,
      subtotal REAL,
      FOREIGN KEY (order_id) REFERENCES orders(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    -- 考勤记录表
    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      check_in TEXT,
      check_out TEXT,
      status TEXT DEFAULT '正常',
      work_hours REAL,
      FOREIGN KEY (employee_id) REFERENCES employees(id)
    );

    -- 绩效考核表
    CREATE TABLE IF NOT EXISTS performance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      period TEXT NOT NULL,
      kpi_score REAL,
      rating TEXT,
      bonus REAL DEFAULT 0,
      review_by INTEGER,
      comment TEXT,
      FOREIGN KEY (employee_id) REFERENCES employees(id),
      FOREIGN KEY (review_by) REFERENCES employees(id)
    );

    -- 请假记录表
    CREATE TABLE IF NOT EXISTS leave_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      employee_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      days REAL NOT NULL,
      reason TEXT,
      status TEXT DEFAULT '待审批',
      approved_by INTEGER,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (employee_id) REFERENCES employees(id),
      FOREIGN KEY (approved_by) REFERENCES employees(id)
    );

    -- 库存流水表
    CREATE TABLE IF NOT EXISTS inventory_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      reference TEXT,
      operator TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    -- 创建索引
    CREATE INDEX IF NOT EXISTS idx_employees_dept ON employees(department_id);
    CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);
    CREATE INDEX IF NOT EXISTS idx_orders_employee ON orders(employee_id);
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
    CREATE INDEX IF NOT EXISTS idx_order_items_product ON order_items(product_id);
    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
    CREATE INDEX IF NOT EXISTS idx_orders_date ON orders(order_date);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_attendance_emp_date ON attendance(employee_id, date);
    CREATE INDEX IF NOT EXISTS idx_performance_emp ON performance(employee_id);
    CREATE INDEX IF NOT EXISTS idx_performance_period ON performance(period);
    CREATE INDEX IF NOT EXISTS idx_leave_emp ON leave_requests(employee_id);
    CREATE INDEX IF NOT EXISTS idx_contracts_customer ON contracts(customer_id);
    CREATE INDEX IF NOT EXISTS idx_inventory_product ON inventory_logs(product_id);
    CREATE INDEX IF NOT EXISTS idx_products_supplier ON products(supplier_id);
    CREATE INDEX IF NOT EXISTS idx_customers_level ON customers(level);
  `);

  // ===== 填充演示数据 =====

  // 部门数据
  const insertDept = initDb.prepare(`
    INSERT INTO departments (name, manager, budget, location) VALUES (?, ?, ?, ?)
  `);
  const departments = [
    ['技术部', '张伟', 5000000, 'A栋3楼'],
    ['市场部', '李娜', 3000000, 'B栋2楼'],
    ['销售部', '王强', 4000000, 'A栋1楼'],
    ['人力资源部', '赵敏', 1500000, 'B栋3楼'],
    ['财务部', '陈静', 2000000, 'A栋2楼'],
    ['产品部', '刘洋', 3500000, 'C栋1楼'],
    ['运营部', '黄磊', 2500000, 'C栋2楼'],
    ['客服部', '周芳', 1800000, 'B栋1楼'],
  ];
  const insertDepts = initDb.transaction((depts: any[][]) => {
    for (const d of depts) insertDept.run(...d);
  });
  insertDepts(departments);

  // 员工数据
  const insertEmp = initDb.prepare(`
    INSERT INTO employees (name, email, department_id, position, salary, hire_date, status, phone) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const employees = [
    ['张伟', 'zhangwei@company.com', 1, '技术总监', 35000, '2018-03-15', '在职', '13800001001'],
    ['李娜', 'lina@company.com', 2, '市场总监', 32000, '2019-06-01', '在职', '13800001002'],
    ['王强', 'wangqiang@company.com', 3, '销售总监', 33000, '2018-01-20', '在职', '13800001003'],
    ['赵敏', 'zhaomin@company.com', 4, 'HR总监', 28000, '2017-09-10', '在职', '13800001004'],
    ['陈静', 'chenjing@company.com', 5, '财务总监', 30000, '2018-05-08', '在职', '13800001005'],
    ['刘洋', 'liuyang@company.com', 6, '产品总监', 34000, '2019-01-15', '在职', '13800001006'],
    ['黄磊', 'huanglei@company.com', 7, '运营总监', 29000, '2020-03-01', '在职', '13800001007'],
    ['周芳', 'zhoufang@company.com', 8, '客服主管', 22000, '2019-11-20', '在职', '13800001008'],
    ['孙明', 'sunming@company.com', 1, '高级工程师', 25000, '2020-07-01', '在职', '13800001009'],
    ['吴红', 'wuhong@company.com', 1, '前端工程师', 18000, '2021-03-15', '在职', '13800001010'],
    ['郑杰', 'zhengjie@company.com', 1, '后端工程师', 20000, '2021-01-10', '在职', '13800001011'],
    ['林小燕', 'linxy@company.com', 2, '市场专员', 12000, '2022-05-20', '在职', '13800001012'],
    ['何坤', 'hekun@company.com', 3, '销售经理', 20000, '2020-09-01', '在职', '13800001013'],
    ['马丽', 'mali@company.com', 3, '销售代表', 10000, '2023-02-14', '在职', '13800001014'],
    ['罗斌', 'luobin@company.com', 4, '招聘专员', 11000, '2022-08-01', '在职', '13800001015'],
    ['谢婷', 'xieting@company.com', 5, '会计', 13000, '2021-06-15', '在职', '13800001016'],
    ['唐浩', 'tanghao@company.com', 6, '产品经理', 22000, '2020-04-01', '在职', '13800001017'],
    ['韩雪', 'hanxue@company.com', 7, '运营专员', 11000, '2023-01-10', '在职', '13800001018'],
    ['曹峰', 'caofeng@company.com', 8, '客服专员', 9000, '2023-06-01', '在职', '13800001019'],
    ['许瑶', 'xuyao@company.com', 1, '测试工程师', 15000, '2022-03-01', '在职', '13800001020'],
    ['冯刚', 'fenggang@company.com', 3, '大客户经理', 25000, '2019-08-15', '在职', '13800001021'],
    ['邓芳', 'dengfang@company.com', 2, '品牌经理', 18000, '2021-01-20', '在职', '13800001022'],
    ['彭超', 'pengchao@company.com', 1, '数据工程师', 22000, '2020-11-01', '在职', '13800001023'],
    ['蒋薇', 'jiangwei@company.com', 4, '培训专员', 12000, '2022-10-15', '在职', '13800001024'],
    ['沈磊', 'shenlei@company.com', 7, '内容运营', 13000, '2022-06-01', '在职', '13800001025'],
    ['宋明', 'songming@company.com', 1, '运维工程师', 19000, '2021-09-01', '离职', '13800001026'],
    ['田甜', 'tiantian@company.com', 5, '出纳', 10000, '2023-04-01', '在职', '13800001027'],
    ['于波', 'yubo@company.com', 6, 'UI设计师', 16000, '2022-01-15', '在职', '13800001028'],
    ['范明', 'fanming@company.com', 3, '区域经理', 23000, '2019-05-01', '在职', '13800001029'],
    ['高洁', 'gaojie@company.com', 8, '售后专员', 9500, '2023-03-01', '在职', '13800001030'],
  ];
  const insertEmps = initDb.transaction((emps: any[][]) => {
    for (const e of emps) insertEmp.run(...e);
  });
  insertEmps(employees);

  // 产品数据
  const insertProd = initDb.prepare(`
    INSERT INTO products (name, category, price, cost, stock, status, supplier) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const products = [
    ['智能手表 Pro', '智能穿戴', 2999, 1200, 500, '在售', '深圳科技有限公司'],
    ['无线耳机 Air', '音频设备', 899, 350, 1200, '在售', '东莞声学科技'],
    ['平板电脑 X1', '电脑设备', 4599, 2200, 300, '在售', '苏州电子集团'],
    ['智能音箱 Mini', '智能家居', 499, 180, 800, '在售', '深圳科技有限公司'],
    ['机械键盘 RGB', '外设配件', 699, 280, 600, '在售', '东莞外设工厂'],
    ['4K显示器 Ultra', '电脑设备', 3299, 1800, 200, '在售', '苏州电子集团'],
    ['运动手环 Lite', '智能穿戴', 299, 90, 1500, '在售', '深圳科技有限公司'],
    ['降噪耳机 Max', '音频设备', 1599, 650, 400, '在售', '东莞声学科技'],
    ['移动电源 20000mAh', '配件', 199, 60, 2000, '在售', '广州电源科技'],
    ['智能台灯', '智能家居', 399, 150, 700, '在售', '杭州智能科技'],
    ['笔记本电脑 Pro', '电脑设备', 8999, 5500, 150, '在售', '苏州电子集团'],
    ['无线鼠标 Ergo', '外设配件', 349, 120, 900, '在售', '东莞外设工厂'],
    ['智能门锁 S1', '智能家居', 1299, 500, 350, '在售', '杭州智能科技'],
    ['便携投影仪', '影音设备', 2599, 1100, 180, '在售', '深圳科技有限公司'],
    ['USB-C 扩展坞', '配件', 449, 160, 1100, '在售', '广州电源科技'],
    ['旧款平板 S2', '电脑设备', 1999, 1000, 50, '下架', '苏州电子集团'],
    ['试用水杯 Smart', '智能家居', 199, 80, 0, '缺货', '杭州智能科技'],
  ];
  const insertProds = initDb.transaction((prods: any[][]) => {
    for (const p of prods) insertProd.run(...p);
  });
  insertProds(products);

  // 客户数据
  const insertCust = initDb.prepare(`
    INSERT INTO customers (name, contact, email, phone, address, level) VALUES (?, ?, ?, ?, ?, ?)
  `);
  const customers = [
    ['北京星辰科技有限公司', '张总', 'zhang@xingchen.com', '010-88880001', '北京市海淀区中关村大街1号', 'VIP'],
    ['上海未来网络科技', '李经理', 'li@weilai.com', '021-66660001', '上海市浦东新区张江路100号', 'VIP'],
    ['广州创新软件公司', '王总', 'wang@chuangxin.com', '020-77770001', '广州市天河区天河路200号', '高级'],
    ['深圳数据智能有限公司', '刘总监', 'liu@shuju.com', '0755-99990001', '深圳市南山区科技园路50号', 'VIP'],
    ['杭州云端科技', '陈经理', 'chen@yunduan.com', '0571-55550001', '杭州市西湖区文三路300号', '高级'],
    ['成都天府软件公司', '赵总', 'zhao@tianfu.com', '028-33330001', '成都市高新区天府大道150号', '普通'],
    ['武汉光谷网络科技', '孙经理', 'sun@guanggu.com', '027-22220001', '武汉市洪山区光谷大道80号', '高级'],
    ['南京紫金科技', '周总', 'zhou@zijin.com', '025-11110001', '南京市江宁区秣陵路60号', '普通'],
    ['西安丝路数据', '吴经理', 'wu@silu.com', '029-44440001', '西安市雁塔区科技路90号', '普通'],
    ['重庆山城科技', '郑总', 'zheng@shancheng.com', '023-55550002', '重庆市渝中区解放碑120号', '高级'],
  ];
  const insertCusts = initDb.transaction((custs: any[][]) => {
    for (const c of custs) insertCust.run(...c);
  });
  insertCusts(customers);

  // 订单数据
  const insertOrder = initDb.prepare(`
    INSERT INTO orders (customer_id, employee_id, order_date, total_amount, status, payment_method, note) 
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const insertOrderItem = initDb.prepare(`
    INSERT INTO order_items (order_id, product_id, quantity, unit_price, subtotal) 
    VALUES (?, ?, ?, ?, ?)
  `);

  const ordersData: any[][] = [
    [1, 13, '2024-01-15', 89970, '已完成', '银行转账', '年度采购'],
    [2, 14, '2024-01-20', 14990, '已完成', '支付宝', '新办公设备'],
    [3, 21, '2024-02-03', 71980, '已完成', '银行转账', '项目需求'],
    [4, 13, '2024-02-10', 53980, '已完成', '微信支付', '技术部门采购'],
    [5, 14, '2024-02-18', 8990, '已完成', '支付宝', '员工福利'],
    [1, 21, '2024-03-01', 269910, '已完成', '银行转账', '大批量采购'],
    [6, 13, '2024-03-08', 44990, '已完成', '信用卡', '办公升级'],
    [7, 14, '2024-03-15', 17980, '已完成', '银行转账', '新员工配置'],
    [8, 21, '2024-03-22', 8990, '已完成', '支付宝', '部门采购'],
    [2, 13, '2024-04-01', 179940, '已完成', '银行转账', '季度采购'],
    [9, 14, '2024-04-10', 134970, '待发货', '银行转账', '年度合同'],
    [10, 21, '2024-04-15', 44990, '待发货', '微信支付', '办公设备'],
    [3, 13, '2024-04-20', 8990, '处理中', '支付宝', '小型采购'],
    [4, 14, '2024-05-01', 17980, '处理中', '信用卡', '补充采购'],
    [5, 21, '2024-05-05', 35990, '已取消', '银行转账', '项目取消'],
  ];

  const orderItemsData: any[][] = [
    // 订单1：年度采购 - 智能手表x10, 无线耳机x20, 平板电脑x5
    [1, 1, 10, 2999, 29990],
    [1, 2, 20, 899, 17980],
    [1, 3, 5, 4599, 22995],
    // 订单2：新办公设备 - 机械键盘x10, 无线鼠标x10
    [2, 5, 10, 699, 6990],
    [2, 12, 10, 349, 3490],
    // 订单3：项目需求 - 笔记本电脑x5, 4K显示器x5
    [3, 11, 5, 8999, 44995],
    [3, 6, 5, 3299, 16495],
    // 订单4：技术部门采购 - 降噪耳机x10, 移动电源x20
    [4, 8, 10, 1599, 15990],
    [4, 9, 20, 199, 3980],
    // 订单5：员工福利 - 运动手环x10, 智能音箱x10
    [5, 7, 10, 299, 2990],
    [5, 4, 10, 499, 4990],
    // 订单6：大批量采购 - 智能手表x30, 平板电脑x10, 4K显示器x20
    [6, 1, 30, 2999, 89970],
    [6, 3, 10, 4599, 45990],
    [6, 6, 20, 3299, 65980],
    // 订单7：办公升级 - 智能门锁x10, 智能台灯x10
    [7, 13, 10, 1299, 12990],
    [7, 10, 10, 399, 3990],
    // 订单8：新员工配置 - 无线耳机x10, 移动电源x10
    [8, 2, 10, 899, 8990],
    [8, 9, 10, 199, 1990],
    // 订单9：部门采购 - 机械键盘x10
    [9, 5, 10, 699, 6990],
    // 订单10：季度采购 - 笔记本电脑x10, 便携投影仪x10
    [10, 11, 10, 8999, 89990],
    [10, 14, 10, 2599, 25990],
    // 订单11：年度合同 - 平板电脑x15, 智能手表x30
    [11, 3, 15, 4599, 68985],
    [11, 1, 30, 2999, 89970],
    // 订单12：办公设备 - 4K显示器x5, 机械键盘x10
    [12, 6, 5, 3299, 16495],
    [12, 5, 10, 699, 6990],
    // 订单13：小型采购 - 降噪耳机x5
    [13, 8, 5, 1599, 7995],
    // 订单14：补充采购 - 扩展坞x20, 无线鼠标x10
    [14, 15, 20, 449, 8980],
    [14, 12, 10, 349, 3490],
    // 订单15：已取消 - 智能音箱x30, 智能台灯x30
    [15, 4, 30, 499, 14970],
    [15, 10, 30, 399, 11970],
  ];

  const insertOrdersAndItems = initDb.transaction(() => {
    for (const o of ordersData) insertOrder.run(...o);
    for (const oi of orderItemsData) insertOrderItem.run(...oi);
  });
  insertOrdersAndItems();

  initDb.close();
  console.log('[BusinessDB] 业务数据库初始化完成');
  console.log(`[BusinessDB] - ${departments.length} 个部门`);
  console.log(`[BusinessDB] - ${employees.length} 名员工`);
  console.log(`[BusinessDB] - ${products.length} 个产品`);
  console.log(`[BusinessDB] - ${customers.length} 个客户`);
  console.log(`[BusinessDB] - ${ordersData.length} 个订单`);
  console.log(`[BusinessDB] - ${orderItemsData.length} 条订单明细`);
}

/**
 * 获取数据库 Schema 描述（供 Agent 工具使用）
 */
export function getSchemaDescription(): string {
  const database = getDb();
  const tables = database.prepare(`
    SELECT name FROM sqlite_master 
    WHERE type='table' AND name NOT LIKE 'sqlite_%' 
    ORDER BY name
  `).all() as { name: string }[];

  let schema = '';
  for (const table of tables) {
    const columns = database.prepare(`PRAGMA table_info(${table.name})`).all() as {
      name: string; type: string; notnull: number; dflt_value: string | null; pk: number;
    }[];
    const fks = database.prepare(`PRAGMA foreign_key_list(${table.name})`).all() as {
      from: string; table: string; to: string;
    }[];

    schema += `\n表 ${table.name}:\n`;
    for (const col of columns) {
      const nullable = col.notnull ? 'NOT NULL' : 'NULL';
      const defaultVal = col.dflt_value ? ` DEFAULT ${col.dflt_value}` : '';
      const pk = col.pk ? ' PRIMARY KEY' : '';
      schema += `  - ${col.name} ${col.type}${pk} ${nullable}${defaultVal}\n`;
    }
    for (const fk of fks) {
      schema += `  → FOREIGN KEY (${fk.from}) REFERENCES ${fk.table}(${fk.to})\n`;
    }
  }
  return schema;
}

/**
 * 获取数据库连接实例（供 Dashboard 等直接查询使用）
 */
export function getDb(): Database.Database {
  return getDbInstance();
}

/**
 * 执行只读 SQL 查询
 * 安全措施：仅允许 SELECT，限制返回行数
 */

export function executeQuery(sql: string, maxRows: number = 100): { columns: string[]; rows: any[][]; rowCount: number; truncated: boolean } {
  const database = getDb();
  
  // 安全校验：只允许 SELECT 语句
  const normalizedSql = sql.trim().toUpperCase();
  if (!normalizedSql.startsWith('SELECT')) {
    throw new Error('安全限制：只允许执行 SELECT 查询语句');
  }

  // 检查是否包含危险关键词
  const forbiddenPatterns = ['INSERT', 'UPDATE', 'DELETE', 'DROP', 'ALTER', 'CREATE', 'ATTACH', 'DETACH', 'REPLACE'];
  for (const pattern of forbiddenPatterns) {
    if (normalizedSql.includes(pattern)) {
      throw new Error(`安全限制：SQL 中不允许包含 ${pattern} 操作`);
    }
  }

  // 添加行数限制（如果用户没有指定 LIMIT）
  let limitedSql = sql.trim();
  if (!normalizedSql.includes('LIMIT')) {
    limitedSql = `${sql.trim()} LIMIT ${maxRows + 1}`;
  }

  const stmt = database.prepare(limitedSql);
  const results = stmt.all() as Record<string, any>[];

  if (results.length === 0) {
    return { columns: [], rows: [], rowCount: 0, truncated: false };
  }

  const columns = Object.keys(results[0]);
  const truncated = results.length > maxRows;
  const rows = results.slice(0, maxRows).map(row => columns.map(col => row[col]));

  return { columns, rows, rowCount: rows.length, truncated };
}

/**
 * 列出所有表名
 */
export function listTables(): string[] {
  const database = getDb();
  const tables = database.prepare(`
    SELECT name FROM sqlite_master 
    WHERE type='table' AND name NOT LIKE 'sqlite_%' 
    ORDER BY name
  `).all() as { name: string }[];
  return tables.map(t => t.name);
}

/**
 * 获取表的字段信息
 */
export function getTableInfo(tableName: string): { column: string; type: string; nullable: boolean; defaultVal: string | null; isPk: boolean }[] {
  const database = getDb();
  // 安全校验表名
  const tables = listTables();
  if (!tables.includes(tableName)) {
    throw new Error(`表 '${tableName}' 不存在。可用的表: ${tables.join(', ')}`);
  }
  
  const columns = database.prepare(`PRAGMA table_info(${tableName})`).all() as {
    name: string; type: string; notnull: number; dflt_value: string | null; pk: number;
  }[];

  return columns.map(col => ({
    column: col.name,
    type: col.type,
    nullable: !col.notnull,
    defaultVal: col.dflt_value,
    isPk: !!col.pk,
  }));
}

export default {
  initBusinessDatabase,
  getSchemaDescription,
  executeQuery,
  listTables,
  getTableInfo,
};
