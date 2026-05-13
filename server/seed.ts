/**
 * 企业模拟数据生成脚本
 * 生成 12 张表的真实业务数据，用于 smart-query-agent 演示
 *
 * 运行方式: npx tsx server/seed.ts
 */
import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, '..', 'data', 'business.db');

// 确保 data 目录存在
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

// 删除旧数据库
if (fs.existsSync(dbPath)) {
  fs.unlinkSync(dbPath);
  console.log('[Seed] 已删除旧数据库');
}

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = OFF'); // Seed 阶段关闭外键检查，提升速度

// ========== 伪随机数生成器（mulberry32，可复现） ==========
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20240101);
function randInt(min: number, max: number) {
  return Math.floor(rand() * (max - min + 1)) + min;
}
function randFloat(min: number, max: number, decimals = 2) {
  return parseFloat((rand() * (max - min) + min).toFixed(decimals));
}
function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}
function pickN<T>(arr: readonly T[], n: number): T[] {
  const shuffled = [...arr];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, n);
}
function pad2(n: number) {
  return String(n).padStart(2, '0');
}

// ========== 数据池 ==========
const SURNAMES = [
  '王','李','张','刘','陈','杨','赵','黄','周','吴','徐','孙','马','朱','胡','郭','林','何','高','罗',
  '郑','梁','谢','宋','唐','韩','曹','许','邓','冯','彭','曾','萧','田','董','潘','袁','于','蔡','蒋',
  '余','杜','叶','程','苏','魏','吕','丁','任','沈','姚','卢','姜','崔','钟','谭','陆','汪','范','金',
] as const;

const GIVEN_NAMES = [
  '伟','芳','娜','敏','静','丽','强','磊','洋','勇','军','杰','涛','明','超','华','慧','文','云','浩',
  '天宇','浩然','子涵','雨泽','博文','思源','嘉懿','煜城','瑾瑜','昊天','思聪','展鹏','笑薇','靖雯','若琳',
  '诗涵','梦琪','欣怡','佳琪','雅婷','美玲','晓红','秀兰','玉梅','淑珍','丽华','建华','玉兰','志强','建军',
  '雪梅','海燕','小红','志明','昊天','宇轩','梓涵','皓轩','一诺','依诺','欣然','子墨','雨桐','宇航','明轩',
] as const;

const CITIES = [
  { city: '北京', prefix: '010' }, { city: '上海', prefix: '021' },
  { city: '广州', prefix: '020' }, { city: '深圳', prefix: '0755' },
  { city: '杭州', prefix: '0571' }, { city: '成都', prefix: '028' },
  { city: '武汉', prefix: '027' }, { city: '南京', prefix: '025' },
  { city: '西安', prefix: '029' }, { city: '重庆', prefix: '023' },
  { city: '天津', prefix: '022' }, { city: '苏州', prefix: '0512' },
  { city: '长沙', prefix: '0731' }, { city: '郑州', prefix: '0371' },
  { city: '合肥', prefix: '0551' }, { city: '厦门', prefix: '0592' },
  { city: '青岛', prefix: '0532' }, { city: '大连', prefix: '0411' },
] as const;

const COMPANY_PREFIXES = [
  '星辰','未来','创新','云端','数据','智联','博远','宏图','汇通','鼎盛',
  '天成','中科','华信','锐思','嘉禾','融创','启明','万维','极光','领航',
  '蓝海','绿洲','金桥','银河','麒麟','凤凰','龙腾','盛世','安达','恒通',
] as const;

const COMPANY_SUFFIXES = [
  '科技有限公司','网络科技有限公司','信息技术有限公司','数据科技有限公司',
  '智能科技有限公司','电子商务有限公司','数码科技有限公司','系统集成有限公司',
  '通讯科技有限公司','软件开发有限公司',
] as const;

const INDUSTRIES = [
  '互联网','金融','制造业','教育','医疗健康','零售','物流','房地产','传媒','能源','咨询','游戏',
] as const;

const DISTRICTS: Record<string, string[]> = {
  '北京': ['海淀区中关村大街','朝阳区望京','西城区金融街','东城区东直门'],
  '上海': ['浦东新区张江','徐汇区漕河泾','杨浦区五角场','长宁区中山公园'],
  '广州': ['天河区珠江新城','海珠区琶洲','番禺区万博','黄埔区科学城'],
  '深圳': ['南山区科技园','福田区华强北','宝安区西乡','龙岗区坂田'],
  '杭州': ['西湖区文三路','滨江区网商路','余杭区未来科技城','拱墅区智慧网谷'],
  '成都': ['高新区天府大道','武侯区人民南路','锦江区春熙路','青羊区光华大道'],
  '武汉': ['洪山区光谷大道','江汉区建设大道','武昌区中南路','东湖高新区'],
  '南京': ['江宁区秣陵','雨花台区软件大道','建邺区河西','栖霞区仙林'],
  '西安': ['雁塔区科技路','高新区丈八沟','碑林区南二环','经开区凤城八路'],
  '重庆': ['渝中区解放碑','江北区观音桥','渝北区新牌坊','南岸区南坪'],
  '天津': ['南开区鞍山西道','河西区友谊路','滨海新区开发区','和平区南京路'],
  '苏州': ['工业园区星湖街','高新区狮山路','吴中区木渎','姑苏区人民路'],
  '长沙': ['岳麓区麓谷','芙蓉区五一大道','雨花区韶山路','天心区芙蓉中路'],
  '郑州': ['金水区经三路','郑东新区CBD','高新区科学大道','二七区大学路'],
  '合肥': ['高新区望江西路','蜀山区黄山路','包河区花园大道','经开区繁华大道'],
  '厦门': ['思明区软件园','湖里区SM广场','集美区大学城','海沧区未来海岸'],
  '青岛': ['崂山区海尔路','市南区香港中路','城阳区正阳路','黄岛区长江路'],
  '大连': ['高新区黄浦路','沙河口区西安路','中山区人民路','甘井子区软件园'],
};

// ========== 1. 创建表结构 ==========
console.log('[Seed] 创建表结构...');
db.exec(`
  CREATE TABLE departments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    manager TEXT,
    budget REAL,
    location TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE employees (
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

  CREATE TABLE suppliers (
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

  CREATE TABLE products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT,
    price REAL,
    cost REAL,
    stock INTEGER DEFAULT 0,
    status TEXT DEFAULT '在售',
    supplier TEXT,
    supplier_id INTEGER,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
  );

  CREATE TABLE customers (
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

  CREATE TABLE contracts (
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

  CREATE TABLE orders (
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

  CREATE TABLE order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER,
    product_id INTEGER,
    quantity INTEGER,
    unit_price REAL,
    subtotal REAL,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
  );

  CREATE TABLE attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    check_in TEXT,
    check_out TEXT,
    status TEXT DEFAULT '正常',
    work_hours REAL,
    FOREIGN KEY (employee_id) REFERENCES employees(id)
  );

  CREATE TABLE performance (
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

  CREATE TABLE leave_requests (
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

  CREATE TABLE inventory_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    type TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    reference TEXT,
    operator TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (product_id) REFERENCES products(id)
  );
`);

// ========== 2. 部门数据 (12) ==========
console.log('[Seed] 插入部门...');
const departments = [
  { name: '技术部', manager: '张伟', budget: 5000000, location: 'A栋3楼' },
  { name: '市场部', manager: '李娜', budget: 3000000, location: 'B栋2楼' },
  { name: '销售部', manager: '王强', budget: 4000000, location: 'A栋1楼' },
  { name: '人力资源部', manager: '赵敏', budget: 1500000, location: 'B栋3楼' },
  { name: '财务部', manager: '陈静', budget: 2000000, location: 'A栋2楼' },
  { name: '产品部', manager: '刘洋', budget: 3500000, location: 'C栋1楼' },
  { name: '运营部', manager: '黄磊', budget: 2500000, location: 'C栋2楼' },
  { name: '客服部', manager: '周芳', budget: 1800000, location: 'B栋1楼' },
  { name: '法务部', manager: '徐明', budget: 1200000, location: 'A栋4楼' },
  { name: '行政部', manager: '郭琳', budget: 1000000, location: 'B栋4楼' },
  { name: '采购部', manager: '杨帆', budget: 2000000, location: 'C栋3楼' },
  { name: '质量部', manager: '吕峰', budget: 1500000, location: 'D栋1楼' },
];

const insertDept = db.prepare('INSERT INTO departments (name, manager, budget, location) VALUES (?, ?, ?, ?)');
const insertDeptBatch = db.transaction(() => {
  for (const d of departments) insertDept.run(d.name, d.manager, d.budget, d.location);
});
insertDeptBatch();

// ========== 3. 供应商数据 (18) ==========
console.log('[Seed] 插入供应商...');
const suppliers = [
  { name: '深圳华强电子科技', contact: '张总', phone: '0755-88880001', city: '深圳', category: '电子', start: '2020-01-15', rating: 5, status: '合作中' },
  { name: '东莞声学科技', contact: '陈工', phone: '0769-88880002', city: '东莞', category: '声学', start: '2019-06-20', rating: 4, status: '合作中' },
  { name: '苏州精密电子', contact: '刘经理', phone: '0512-88880003', city: '苏州', category: '电子', start: '2019-03-10', rating: 5, status: '合作中' },
  { name: '杭州智联科技', contact: '王总', phone: '0571-88880004', city: '杭州', category: '智能硬件', start: '2020-08-01', rating: 4, status: '合作中' },
  { name: '东莞外设工厂', contact: '赵经理', phone: '0769-88880005', city: '东莞', category: '外设', start: '2021-02-15', rating: 4, status: '合作中' },
  { name: '广州广源科技', contact: '黄总', phone: '020-88880006', city: '广州', category: '配件', start: '2020-11-20', rating: 3, status: '合作中' },
  { name: '深圳创新显示', contact: '孙经理', phone: '0755-88880007', city: '深圳', category: '显示器', start: '2021-05-10', rating: 4, status: '合作中' },
  { name: '上海微电子', contact: '吴总', phone: '021-88880008', city: '上海', category: '芯片', start: '2019-09-01', rating: 5, status: '合作中' },
  { name: '北京中科智能', contact: '郑总', phone: '010-88880009', city: '北京', category: 'AI', start: '2022-01-15', rating: 4, status: '合作中' },
  { name: '东莞模具制造厂', contact: '何经理', phone: '0769-88880010', city: '东莞', category: '模具', start: '2020-04-20', rating: 3, status: '合作中' },
  { name: '深圳光通讯科技', contact: '林总', phone: '0755-88880011', city: '深圳', category: '光电', start: '2021-08-15', rating: 4, status: '合作中' },
  { name: '苏州精密模具', contact: '马经理', phone: '0512-88880012', city: '苏州', category: '模具', start: '2021-03-01', rating: 3, status: '暂停' },
  { name: '杭州云视科技', contact: '唐总', phone: '0571-88880013', city: '杭州', category: '影音', start: '2020-06-10', rating: 4, status: '合作中' },
  { name: '广州电池科技', contact: '冯总', phone: '020-88880014', city: '广州', category: '电池', start: '2019-12-01', rating: 4, status: '合作中' },
  { name: '东莞五金制品', contact: '谢经理', phone: '0769-88880015', city: '东莞', category: '五金', start: '2022-03-20', rating: 3, status: '合作中' },
  { name: '深圳半导体科技', contact: '曹总', phone: '0755-88880016', city: '深圳', category: '半导体', start: '2020-09-15', rating: 5, status: '合作中' },
  { name: '上海声学研究所', contact: '彭教授', phone: '021-88880017', city: '上海', category: '声学', start: '2021-11-01', rating: 5, status: '合作中' },
  { name: '北京智家科技', contact: '邓总', phone: '010-88880018', city: '北京', category: '智能家居', start: '2022-06-15', rating: 4, status: '合作中' },
];

const insertSupplier = db.prepare(
  'INSERT INTO suppliers (name, contact, phone, city, category, cooperation_start, rating, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
);
const insertSupplierBatch = db.transaction(() => {
  for (const s of suppliers) insertSupplier.run(s.name, s.contact, s.phone, s.city, s.category, s.start, s.rating, s.status);
});
insertSupplierBatch();

// ========== 4. 员工数据 (100) ==========
console.log('[Seed] 插入员工...');

// 部门 → [总监名, 经理数, 主管数, 专员数]
const deptStaffing: { deptName: string; director: string; managers: number; supervisors: number; staff: number }[] = [
  { deptName: '技术部', director: '张伟', managers: 2, supervisors: 2, staff: 9 },
  { deptName: '市场部', director: '李娜', managers: 1, supervisors: 2, staff: 5 },
  { deptName: '销售部', director: '王强', managers: 2, supervisors: 2, staff: 11 },
  { deptName: '人力资源部', director: '赵敏', managers: 1, supervisors: 1, staff: 3 },
  { deptName: '财务部', director: '陈静', managers: 1, supervisors: 1, staff: 4 },
  { deptName: '产品部', director: '刘洋', managers: 1, supervisors: 2, staff: 6 },
  { deptName: '运营部', director: '黄磊', managers: 1, supervisors: 2, staff: 6 },
  { deptName: '客服部', director: '周芳', managers: 1, supervisors: 1, staff: 6 },
  { deptName: '法务部', director: '徐明', managers: 1, supervisors: 0, staff: 3 },
  { deptName: '行政部', director: '郭琳', managers: 1, supervisors: 1, staff: 4 },
  { deptName: '采购部', director: '杨帆', managers: 1, supervisors: 1, staff: 4 },
  { deptName: '质量部', director: '吕峰', managers: 1, supervisors: 1, staff: 4 },
];

const positionSalary: Record<string, [number, number]> = {
  '技术总监': [32000, 38000], '高级工程师': [22000, 30000], '后端工程师': [18000, 25000],
  '前端工程师': [16000, 23000], '测试工程师': [13000, 18000], '运维工程师': [16000, 22000],
  '数据工程师': [20000, 28000],
  '市场总监': [30000, 36000], '品牌经理': [16000, 22000], '市场专员': [10000, 15000],
  '内容运营': [10000, 15000],
  '销售总监': [30000, 38000], '区域经理': [18000, 25000], '大客户经理': [20000, 28000],
  '销售经理': [15000, 22000], '销售代表': [8000, 14000],
  'HR总监': [26000, 32000], '招聘专员': [10000, 14000], '培训专员': [10000, 14000],
  '薪酬专员': [11000, 15000],
  '财务总监': [28000, 34000], '会计': [11000, 16000], '出纳': [8000, 12000],
  '产品总监': [30000, 36000], '产品经理': [18000, 25000], 'UI设计师': [14000, 20000],
  '交互设计师': [15000, 22000],
  '运营总监': [26000, 32000], '运营专员': [9000, 14000], '活动策划': [10000, 15000],
  '数据分析师': [12000, 18000],
  '客服主管': [14000, 18000], '客服专员': [7000, 11000], '售后专员': [8000, 12000],
  '法务总监': [28000, 34000], '法务专员': [12000, 18000], '合同专员': [10000, 15000],
  '行政总监': [22000, 28000], '行政专员': [8000, 12000], '前台': [6000, 9000],
  '采购总监': [24000, 30000], '采购专员': [10000, 15000], '供应商管理': [12000, 16000],
  '质量总监': [24000, 30000], '质量工程师': [12000, 18000], '质检员': [8000, 12000],
};

const insertEmp = db.prepare(
  'INSERT INTO employees (name, email, department_id, position, salary, hire_date, status, phone) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
);

let empIdCounter = 1;
const usedNames = new Set<string>();
const departmentMap: Record<string, number> = {};
const directorMap: Record<string, number> = {}; // deptName → employeeId
const allEmployeeIds: number[] = [];
const activeEmployeeIds: number[] = [];

function genName(): string {
  let name: string;
  let attempts = 0;
  do {
    name = pick(SURNAMES) + pick(GIVEN_NAMES);
    attempts++;
  } while (usedNames.has(name) && attempts < 200);
  usedNames.add(name);
  return name;
}

function genEmpRow(deptId: number, position: string, salaryMin: number, salaryMax: number, hireYear: number, status: string): any[] {
  const name = genName();
  const pinyin = name.length <= 3 ? 'user' + empIdCounter : 'user' + empIdCounter;
  const email = `${pinyin}@company.com`;
  const salary = randInt(salaryMin, salaryMax);
  const month = randInt(1, 12);
  const day = randInt(1, 28);
  const phone = `138${String(randInt(10000000, 99999999))}`;
  empIdCounter++;
  return [name, email, deptId, position, salary, `${hireYear}-${pad2(month)}-${pad2(day)}`, status, phone];
}

const insertEmpBatch = db.transaction(() => {
  for (const ds of deptStaffing) {
    const deptId = departments.findIndex(d => d.name === ds.deptName) + 1;
    departmentMap[ds.deptName] = deptId;

    // 总监（固定名字，匹配部门表）
    const dirRow: any[] = [ds.director, `${ds.director.toLowerCase()}@company.com`, deptId,
      `${ds.deptName.replace('部', '')}总监`,
      randInt(
        positionSalary[`${ds.deptName.replace('部', '')}总监`]?.[0] || 25000,
        positionSalary[`${ds.deptName.replace('部', '')}总监`]?.[1] || 35000,
      ),
      `${2017 + randInt(0, 2)}-${pad2(randInt(1, 12))}-${pad2(randInt(1, 28))}`,
      '在职', `138${String(randInt(10000000, 99999999))}`];
    insertEmp.run(...dirRow);
    directorMap[ds.deptName] = empIdCounter;
    allEmployeeIds.push(empIdCounter);
    activeEmployeeIds.push(empIdCounter);
    empIdCounter++;

    // 经理
    const managerPositions = getPositionsForDept(ds.deptName, 'manager');
    for (let i = 0; i < ds.managers; i++) {
      const pos = pick(managerPositions);
      const [lo, hi] = positionSalary[pos] || [15000, 22000];
      const hireYear = 2018 + randInt(0, 4);
      const row = genEmpRow(deptId, pos, lo, hi, hireYear, '在职');
      insertEmp.run(...row);
      allEmployeeIds.push(empIdCounter - 1);
      activeEmployeeIds.push(empIdCounter - 1);
    }

    // 主管
    const supPositions = getPositionsForDept(ds.deptName, 'supervisor');
    for (let i = 0; i < ds.supervisors; i++) {
      const pos = pick(supPositions);
      const [lo, hi] = positionSalary[pos] || [10000, 15000];
      const hireYear = 2019 + randInt(0, 3);
      const row = genEmpRow(deptId, pos, lo, hi, hireYear, '在职');
      insertEmp.run(...row);
      allEmployeeIds.push(empIdCounter - 1);
      activeEmployeeIds.push(empIdCounter - 1);
    }

    // 专员
    const staffPositions = getPositionsForDept(ds.deptName, 'staff');
    for (let i = 0; i < ds.staff; i++) {
      const pos = pick(staffPositions);
      const [lo, hi] = positionSalary[pos] || [8000, 13000];
      const hireYear = 2020 + randInt(0, 4);
      const isResigned = rand() < 0.10; // 10% 离职率
      const row = genEmpRow(deptId, pos, lo, hi, hireYear, isResigned ? '离职' : '在职');
      insertEmp.run(...row);
      allEmployeeIds.push(empIdCounter - 1);
      if (!isResigned) activeEmployeeIds.push(empIdCounter - 1);
    }
  }
});

function getPositionsForDept(deptName: string, level: 'manager' | 'supervisor' | 'staff'): string[] {
  const map: Record<string, Record<string, string[]>> = {
    '技术部': { manager: ['高级工程师', '前端工程师'], supervisor: ['后端工程师', '测试工程师'], staff: ['前端工程师', '后端工程师', '测试工程师', '运维工程师', '数据工程师'] },
    '市场部': { manager: ['品牌经理'], supervisor: ['市场专员'], staff: ['市场专员', '内容运营'] },
    '销售部': { manager: ['区域经理', '大客户经理'], supervisor: ['销售经理'], staff: ['销售代表', '销售经理'] },
    '人力资源部': { manager: ['招聘专员'], supervisor: ['培训专员'], staff: ['招聘专员', '培训专员', '薪酬专员'] },
    '财务部': { manager: ['会计'], supervisor: ['会计'], staff: ['会计', '出纳'] },
    '产品部': { manager: ['产品经理'], supervisor: ['UI设计师'], staff: ['产品经理', 'UI设计师', '交互设计师'] },
    '运营部': { manager: ['活动策划'], supervisor: ['数据分析师'], staff: ['运营专员', '活动策划', '数据分析师'] },
    '客服部': { manager: ['客服主管'], supervisor: ['客服主管'], staff: ['客服专员', '售后专员'] },
    '法务部': { manager: ['法务专员'], supervisor: [], staff: ['法务专员', '合同专员'] },
    '行政部': { manager: ['行政专员'], supervisor: ['行政专员'], staff: ['行政专员', '前台'] },
    '采购部': { manager: ['供应商管理'], supervisor: ['采购专员'], staff: ['采购专员', '供应商管理'] },
    '质量部': { manager: ['质量工程师'], supervisor: ['质量工程师'], staff: ['质量工程师', '质检员'] },
  };
  return map[deptName]?.[level] || ['专员'];
}

insertEmpBatch();
console.log(`  → ${allEmployeeIds.length} 名员工 (${activeEmployeeIds.length} 在职, ${allEmployeeIds.length - activeEmployeeIds.length} 离职)`);

// ========== 5. 产品数据 (50) ==========
console.log('[Seed] 插入产品...');
const productsData: { name: string; category: string; price: number; cost: number; stock: number; status: string; supplier: string; supplierId: number }[] = [
  // 智能穿戴 (7) - 供应商: 1(华强), 8(上海微电子), 14(广州电池)
  { name: '智能手表 Pro', category: '智能穿戴', price: 2999, cost: 1200, stock: 500, status: '在售', supplier: '深圳华强电子科技', supplierId: 1 },
  { name: '智能手表 SE', category: '智能穿戴', price: 1599, cost: 650, stock: 800, status: '在售', supplier: '深圳华强电子科技', supplierId: 1 },
  { name: '运动手环 Lite', category: '智能穿戴', price: 299, cost: 90, stock: 1500, status: '在售', supplier: '广州电池科技', supplierId: 14 },
  { name: 'AR智能眼镜 X1', category: '智能穿戴', price: 3999, cost: 1800, stock: 200, status: '在售', supplier: '上海微电子', supplierId: 8 },
  { name: '健康监测手环', category: '智能穿戴', price: 499, cost: 180, stock: 1200, status: '在售', supplier: '广州电池科技', supplierId: 14 },
  { name: '儿童定位手表', category: '智能穿戴', price: 699, cost: 280, stock: 600, status: '在售', supplier: '深圳华强电子科技', supplierId: 1 },
  { name: '智能戒指 S1', category: '智能穿戴', price: 1299, cost: 520, stock: 350, status: '在售', supplier: '上海微电子', supplierId: 8 },
  // 音频设备 (7) - 供应商: 2(东莞声学), 17(上海声学)
  { name: '无线耳机 Air', category: '音频设备', price: 899, cost: 350, stock: 1200, status: '在售', supplier: '东莞声学科技', supplierId: 2 },
  { name: '降噪耳机 Max', category: '音频设备', price: 1599, cost: 650, stock: 400, status: '在售', supplier: '东莞声学科技', supplierId: 2 },
  { name: '蓝牙音箱 Boom', category: '音频设备', price: 399, cost: 150, stock: 900, status: '在售', supplier: '东莞声学科技', supplierId: 2 },
  { name: '头戴式耳机 Studio', category: '音频设备', price: 899, cost: 380, stock: 500, status: '在售', supplier: '上海声学研究所', supplierId: 17 },
  { name: 'TWS耳塞 Mini', category: '音频设备', price: 299, cost: 100, stock: 2000, status: '在售', supplier: '东莞声学科技', supplierId: 2 },
  { name: '会议全向麦克风', category: '音频设备', price: 1299, cost: 550, stock: 300, status: '在售', supplier: '上海声学研究所', supplierId: 17 },
  { name: '音频接收器', category: '音频设备', price: 199, cost: 65, stock: 1500, status: '在售', supplier: '东莞声学科技', supplierId: 2 },
  // 电脑设备 (8) - 供应商: 3(苏州精密), 7(创新显示), 16(深圳半导体)
  { name: '笔记本电脑 Pro', category: '电脑设备', price: 8999, cost: 5500, stock: 150, status: '在售', supplier: '深圳半导体科技', supplierId: 16 },
  { name: '平板电脑 X1', category: '电脑设备', price: 4599, cost: 2200, stock: 300, status: '在售', supplier: '苏州精密电子', supplierId: 3 },
  { name: '4K显示器 Ultra', category: '电脑设备', price: 3299, cost: 1800, stock: 200, status: '在售', supplier: '深圳创新显示', supplierId: 7 },
  { name: '商用台式机 D1', category: '电脑设备', price: 5999, cost: 3500, stock: 180, status: '在售', supplier: '深圳半导体科技', supplierId: 16 },
  { name: '便携笔记本 Air', category: '电脑设备', price: 6999, cost: 4200, stock: 220, status: '在售', supplier: '深圳半导体科技', supplierId: 16 },
  { name: '2K显示器 Pro', category: '电脑设备', price: 2199, cost: 1100, stock: 350, status: '在售', supplier: '深圳创新显示', supplierId: 7 },
  { name: '迷你主机 Mini', category: '电脑设备', price: 3999, cost: 2400, stock: 280, status: '在售', supplier: '苏州精密电子', supplierId: 3 },
  { name: '旧款平板 S2', category: '电脑设备', price: 1999, cost: 1000, stock: 0, status: '下架', supplier: '苏州精密电子', supplierId: 3 },
  // 智能家居 (7) - 供应商: 4(智联), 9(中科), 18(智家)
  { name: '智能音箱 Mini', category: '智能家居', price: 499, cost: 180, stock: 800, status: '在售', supplier: '杭州智联科技', supplierId: 4 },
  { name: '智能台灯', category: '智能家居', price: 399, cost: 150, stock: 700, status: '在售', supplier: '杭州智联科技', supplierId: 4 },
  { name: '智能门锁 S1', category: '智能家居', price: 1299, cost: 500, stock: 350, status: '在售', supplier: '北京智家科技', supplierId: 18 },
  { name: '扫地机器人', category: '智能家居', price: 2499, cost: 1200, stock: 250, status: '在售', supplier: '北京中科智能', supplierId: 9 },
  { name: '智能摄像头', category: '智能家居', price: 399, cost: 160, stock: 900, status: '在售', supplier: '北京智家科技', supplierId: 18 },
  { name: '智能温控器', category: '智能家居', price: 899, cost: 380, stock: 400, status: '在售', supplier: '杭州智联科技', supplierId: 4 },
  { name: '智能水杯', category: '智能家居', price: 199, cost: 80, stock: 0, status: '缺货', supplier: '杭州智联科技', supplierId: 4 },
  // 外设配件 (7) - 供应商: 5(东莞外设), 10(东莞模具), 15(东莞五金)
  { name: '机械键盘 RGB', category: '外设配件', price: 699, cost: 280, stock: 600, status: '在售', supplier: '东莞外设工厂', supplierId: 5 },
  { name: '无线鼠标 Ergo', category: '外设配件', price: 349, cost: 120, stock: 900, status: '在售', supplier: '东莞外设工厂', supplierId: 5 },
  { name: 'USB-C扩展坞', category: '外设配件', price: 449, cost: 160, stock: 1100, status: '在售', supplier: '东莞外设工厂', supplierId: 5 },
  { name: '电竞鼠标 Pro', category: '外设配件', price: 599, cost: 240, stock: 500, status: '在售', supplier: '东莞外设工厂', supplierId: 5 },
  { name: '无线充电板', category: '外设配件', price: 199, cost: 70, stock: 1500, status: '在售', supplier: '广州电池科技', supplierId: 14 },
  { name: '人体工学椅', category: '外设配件', price: 2999, cost: 1500, stock: 120, status: '在售', supplier: '东莞五金制品', supplierId: 15 },
  { name: '显示器支架', category: '外设配件', price: 299, cost: 110, stock: 800, status: '在售', supplier: '东莞模具制造厂', supplierId: 10 },
  // 配件 (7) - 供应商: 6(广源), 11(光通讯), 14(电池)
  { name: '移动电源 20000mAh', category: '配件', price: 199, cost: 60, stock: 2000, status: '在售', supplier: '广州电池科技', supplierId: 14 },
  { name: 'Type-C数据线', category: '配件', price: 49, cost: 12, stock: 3000, status: '在售', supplier: '深圳光通讯科技', supplierId: 11 },
  { name: '笔记本内胆包', category: '配件', price: 129, cost: 40, stock: 1000, status: '在售', supplier: '广州广源科技', supplierId: 6 },
  { name: '手机支架', category: '配件', price: 69, cost: 18, stock: 1800, status: '在售', supplier: '广州广源科技', supplierId: 6 },
  { name: '屏幕贴膜套装', category: '配件', price: 39, cost: 8, stock: 2500, status: '在售', supplier: '广州广源科技', supplierId: 6 },
  { name: '硅胶键盘保护膜', category: '配件', price: 29, cost: 6, stock: 2000, status: '在售', supplier: '广州广源科技', supplierId: 6 },
  { name: '收纳包套装', category: '配件', price: 89, cost: 25, stock: 1200, status: '在售', supplier: '广州广源科技', supplierId: 6 },
  // 影音设备 (7) - 供应商: 13(云视)
  { name: '便携投影仪', category: '影音设备', price: 2599, cost: 1100, stock: 180, status: '在售', supplier: '杭州云视科技', supplierId: 13 },
  { name: '电视棒 4K', category: '影音设备', price: 499, cost: 200, stock: 600, status: '在售', supplier: '杭州云视科技', supplierId: 13 },
  { name: 'VR一体机', category: '影音设备', price: 3499, cost: 1800, stock: 150, status: '在售', supplier: '杭州云视科技', supplierId: 13 },
  { name: '便携蓝牙音箱', category: '影音设备', price: 199, cost: 70, stock: 1500, status: '在售', supplier: '东莞声学科技', supplierId: 2 },
  { name: '家庭影院套装', category: '影音设备', price: 5999, cost: 3200, stock: 80, status: '在售', supplier: '杭州云视科技', supplierId: 13 },
  { name: '无线投屏器', category: '影音设备', price: 349, cost: 130, stock: 700, status: '在售', supplier: '深圳光通讯科技', supplierId: 11 },
  { name: '录音笔', category: '影音设备', price: 799, cost: 350, stock: 400, status: '在售', supplier: '东莞声学科技', supplierId: 2 },
];

const insertProd = db.prepare(
  'INSERT INTO products (name, category, price, cost, stock, status, supplier, supplier_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
);
const insertProdBatch = db.transaction(() => {
  for (const p of productsData) insertProd.run(p.name, p.category, p.price, p.cost, p.stock, p.status, p.supplier, p.supplierId);
});
insertProdBatch();

// 产品按类别索引
const productsByCategory: Record<string, number[]> = {};
for (let i = 0; i < productsData.length; i++) {
  const cat = productsData[i].category;
  if (!productsByCategory[cat]) productsByCategory[cat] = [];
  productsByCategory[cat].push(i + 1); // product_id = index + 1
}
const activeProductIds = productsData.filter(p => p.status === '在售').map((_, i) => i + 1);

// ========== 6. 客户数据 (80) ==========
console.log('[Seed] 插入客户...');
const insertCust = db.prepare(
  'INSERT INTO customers (name, contact, email, phone, address, level, industry) VALUES (?, ?, ?, ?, ?, ?, ?)'
);

// 客户等级分布：VIP 12 (15%), 高级 28 (35%), 普通 40 (50%)
const customerLevels: string[] = [
  ...Array(12).fill('VIP'), ...Array(28).fill('高级'), ...Array(40).fill('普通'),
];
const shuffledLevels = [...customerLevels];
for (let i = shuffledLevels.length - 1; i > 0; i--) {
  const j = Math.floor(rand() * (i + 1));
  [shuffledLevels[i], shuffledLevels[j]] = [shuffledLevels[j], shuffledLevels[i]];
}

const customerIds: number[] = [];
const vipCustomerIds: number[] = [];
const highCustomerIds: number[] = [];

const insertCustBatch = db.transaction(() => {
  for (let i = 0; i < 80; i++) {
    const level = shuffledLevels[i];
    const cityInfo = pick(CITIES);
    const industry = pick(INDUSTRIES);
    const prefix = pick(COMPANY_PREFIXES);
    const suffix = pick(COMPANY_SUFFIXES);
    const companyName = `${cityInfo.city}${prefix}${suffix}`;
    const districtList = DISTRICTS[cityInfo.city] || ['某某路1号'];
    const address = `${cityInfo.city}市${pick(districtList)}`;
    const phone = `${cityInfo.prefix}-${String(randInt(10000000, 99999999))}`;
    const contactNames = ['张总','李经理','王总','陈总监','刘经理','赵总','孙经理','周总','吴经理','郑总监',
      '何总','马经理','林总监','黄总','杨经理','徐总','韩经理','唐总','曹经理','冯总'];
    const contact = pick(contactNames);

    insertCust.run(companyName, contact, `${prefix.toLowerCase()}@example.com`, phone, address, level, industry);
    const id = i + 1;
    customerIds.push(id);
    if (level === 'VIP') vipCustomerIds.push(id);
    else if (level === '高级') highCustomerIds.push(id);
  }
});
insertCustBatch();

// ========== 7. 合同数据 (~100) ==========
console.log('[Seed] 插入合同...');
const insertContract = db.prepare(
  'INSERT INTO contracts (customer_id, contract_no, amount, start_date, end_date, status, sign_employee_id) VALUES (?, ?, ?, ?, ?, ?, ?)'
);

// 合同主要给 VIP 和高级客户
const contractTargets = [...vipCustomerIds, ...highCustomerIds];
const salesDeptEmpIds = allEmployeeIds.filter((_, i) => {
  // 粗略取销售部员工（dept_id=3，约第 30-45 号员工）
  return i >= 29 && i < 46;
});
const validSalesEmpIds = salesDeptEmpIds.length > 0 ? salesDeptEmpIds : activeEmployeeIds.slice(0, 15);

const insertContractBatch = db.transaction(() => {
  for (let i = 0; i < 100; i++) {
    const custId = pick(contractTargets);
    const year = randInt(2023, 2025);
    const startMonth = randInt(1, 10);
    const duration = randInt(1, 3); // 1-3 年
    const endYear = year + duration;
    const startDate = `${year}-${pad2(startMonth)}-01`;
    const endDate = `${Math.min(endYear, 2026)}-${pad2(startMonth)}-01`;
    const amount = randInt(5, 200) * 10000; // 5万~200万
    const statusRand = rand();
    const status = year < 2025 ? (statusRand < 0.7 ? '已完成' : '已终止') : '执行中';
    const contractNo = `HT${year}${pad2(randInt(1, 999)).padStart(3, '0')}${pad2(i + 1).padStart(4, '0')}`;
    const empId = pick(validSalesEmpIds);

    insertContract.run(custId, contractNo, amount, startDate, endDate, status, empId);
  }
});
insertContractBatch();

// ========== 8. 订单 + 订单明细 (800 + ~2500) ==========
console.log('[Seed] 插入订单和明细...');
const insertOrder = db.prepare(
  'INSERT INTO orders (customer_id, employee_id, order_date, total_amount, status, payment_method, note) VALUES (?, ?, ?, ?, ?, ?, ?)'
);
const insertOrderItem = db.prepare(
  'INSERT INTO order_items (order_id, product_id, quantity, unit_price, subtotal) VALUES (?, ?, ?, ?, ?)'
);

const statusWeights = [
  { status: '已完成', w: 70 }, { status: '待发货', w: 10 },
  { status: '处理中', w: 10 }, { status: '已取消', w: 10 },
];
const paymentMethods = ['银行转账', '银行转账', '银行转账', '银行转账', '支付宝', '支付宝', '微信支付', '微信支付', '信用卡', '信用卡'];
const notes = ['年度采购', '季度采购', '新办公设备', '项目需求', '部门采购', '员工福利', '补充采购', '大批量采购', '紧急采购', '客户指定', '展会备货', '换新升级', '常规采购', '新员工配置', ''];

// 月度订单分布（季节性：Q1 淡、Q2/Q3 稳、Q4 旺）
const monthlyOrderCounts: number[] = [
  28, 25, 30,  // 2023 Q1 (83)
  32, 35, 33,  // 2023 Q2 (100)
  30, 32, 34,  // 2023 Q3 (96)
  38, 40, 42,  // 2023 Q4 (120) → 2023 总 399
  27, 24, 29,  // 2024 Q1 (80)
  31, 33, 32,  // 2024 Q2 (96)
  30, 31, 33,  // 2024 Q3 (94)
  37, 39, 41,  // 2024 Q4 (117) → 2024 总 387
  28, 25, 30,  // 2025 Q1 (83)
  32, 34, 33,  // 2025 Q2 (99)
  30, 31, 32,  // 2025 Q3 (93)
  37, 39, 41,  // 2025 Q4 (117) → 2025 总 392 (含部分待处理)
];
// 总计 ~1178，但我们只要 800，按比例缩放
const totalRaw = monthlyOrderCounts.reduce((a, b) => a + b, 0);
const scale = 800 / totalRaw;
const monthlyTargets = monthlyOrderCounts.map(c => Math.max(1, Math.round(c * scale)));

let orderIdCounter = 0;
const allOrderIds: number[] = [];

const insertOrdersBatch = db.transaction(() => {
  let monthIndex = 0;
  for (let year = 2023; year <= 2025; year++) {
    for (let month = 1; month <= 12; month++) {
      const orderCount = monthlyTargets[monthIndex++];
      for (let i = 0; i < orderCount; i++) {
        const custId = pick(customerIds);
        const empId = pick(validSalesEmpIds);
        const day = randInt(1, 28);
        const orderDate = `${year}-${pad2(month)}-${pad2(day)}`;

        // 根据客户等级决定订单金额范围
        const custLevel = shuffledLevels[custId - 1];
        let minAmount: number, maxAmount: number;
        if (custLevel === 'VIP') { minAmount = 50000; maxAmount = 500000; }
        else if (custLevel === '高级') { minAmount = 10000; maxAmount = 100000; }
        else { minAmount = 1000; maxAmount = 30000; }

        // 生成 1-5 个产品明细
        const itemCount = randInt(1, 5);
        const selectedProducts = pickN(productsData.filter(p => p.status !== '下架'), itemCount);
        let totalAmount = 0;

        orderIdCounter++;
        const orderId = orderIdCounter;
        allOrderIds.push(orderId);

        // 状态选择（70%已完成, 10%待发货, 10%处理中, 10%已取消）
        const sr = rand() * 100;
        let orderStatus: string;
        if (sr < 70) orderStatus = '已完成';
        else if (sr < 80) orderStatus = '待发货';
        else if (sr < 90) orderStatus = '处理中';
        else orderStatus = '已取消';

        // 对于 2025 年底和未来的订单，增加待处理比例
        if (year === 2025 && month >= 10) {
          const r2 = rand() * 100;
          if (r2 < 40) orderStatus = '待发货';
          else if (r2 < 70) orderStatus = '处理中';
          else if (r2 < 85) orderStatus = '已完成';
          else orderStatus = '已取消';
        }

        const payment = pick(paymentMethods);
        const note = pick(notes);

        insertOrder.run(custId, empId, orderDate, 0, orderStatus, payment, note);

        // 插入订单明细
        for (const prod of selectedProducts) {
          const productId = productsData.indexOf(prod) + 1;
          const qty = custLevel === 'VIP' ? randInt(5, 50) : custLevel === '高级' ? randInt(2, 20) : randInt(1, 5);
          const unitPrice = prod.price;
          const subtotal = qty * unitPrice;
          totalAmount += subtotal;
          insertOrderItem.run(orderId, productId, qty, unitPrice, subtotal);
        }

        // 更新订单总金额
        db.prepare('UPDATE orders SET total_amount = ? WHERE id = ?').run(totalAmount, orderId);
      }
    }
  }
});
insertOrdersBatch();

// ========== 9. 考勤数据 (2025 全年, ~25000) ==========
console.log('[Seed] 插入考勤记录...');

// 先生成请假记录，考勤需要引用
const leaveTypes = [
  { type: '年假', w: 40 }, { type: '病假', w: 25 }, { type: '事假', w: 20 },
  { type: '调休', w: 10 }, { type: '加班', w: 5 },
];
const leaveReasons = [
  '个人事务', '家中有事', '身体不适', '就医', '陪家人',
  '休假旅行', '搬家', '办理证件', '参加培训', '加班调休',
  '年假休息', '家庭聚会', '驾照考试', '房屋维修', '感冒发烧',
];

interface LeaveRecord {
  employeeId: number;
  startDate: string;
  endDate: string;
  status: string;
}

// 生成 2025 年请假记录
const leaveRecords: LeaveRecord[] = [];
const insertLeave = db.prepare(
  'INSERT INTO leave_requests (employee_id, type, start_date, end_date, days, reason, status, approved_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
);

const insertLeaveBatch = db.transaction(() => {
  const leaveCount = randInt(180, 220);
  for (let i = 0; i < leaveCount; i++) {
    const empId = pick(activeEmployeeIds);
    const typeObj = leaveTypes.find(() => true); // 简化：随机选类型
    const r = rand() * 100;
    let type: string;
    if (r < 40) type = '年假';
    else if (r < 65) type = '病假';
    else if (r < 85) type = '事假';
    else if (r < 95) type = '调休';
    else type = '加班';

    const month = randInt(1, 12);
    const startDay = randInt(1, 25);
    let days: number;
    if (type === '病假' || type === '事假') days = randFloat(0.5, 2, 1);
    else if (type === '加班') days = randFloat(0.5, 1, 1);
    else days = randFloat(1, 5, 1); // 年假/调休 1-5 天

    const startDate = `2025-${pad2(month)}-${pad2(startDay)}`;
    const endDay = Math.min(startDay + Math.ceil(days) - 1, 28);
    const endDate = `2025-${pad2(month)}-${pad2(endDay)}`;

    const sr = rand() * 100;
    const status = sr < 85 ? '已批准' : sr < 95 ? '待审批' : '已驳回';

    // 审批人：该员工部门的总监
    const empDeptIdx = allEmployeeIds.indexOf(empId);
    // 简化：用 HR 部门的人审批
    const approverId = pick(activeEmployeeIds.filter(id => id <= 40)); // 前面的一些员工当审批人
    const reason = pick(leaveReasons);

    insertLeave.run(empId, type, startDate, endDate, days, reason, status, approverId, `2025-${pad2(month)}-${pad2(Math.max(1, startDay - randInt(1, 7)))} 09:00:00`);

    if (status === '已批准') {
      leaveRecords.push({ employeeId: empId, startDate, endDate, status });
    }
  }
});
insertLeaveBatch();

// 生成 2025 年工作日列表
const workdays2025: string[] = [];
for (let m = 1; m <= 12; m++) {
  const daysInMonth = new Date(2025, m, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    const dow = new Date(2025, m - 1, d).getDay();
    if (dow !== 0 && dow !== 6) {
      workdays2025.push(`2025-${pad2(m)}-${pad2(d)}`);
    }
  }
}

// 检查某员工某天是否在请假
function isOnLeave(empId: number, date: string): boolean {
  return leaveRecords.some(lr =>
    lr.employeeId === empId && date >= lr.startDate && date <= lr.endDate
  );
}

const insertAttendance = db.prepare(
  'INSERT INTO attendance (employee_id, date, check_in, check_out, status, work_hours) VALUES (?, ?, ?, ?, ?, ?)'
);

const insertAttendanceBatch = db.transaction(() => {
  let count = 0;
  for (const empId of activeEmployeeIds) {
    for (const day of workdays2025) {
      if (isOnLeave(empId, day)) {
        insertAttendance.run(empId, day, null, null, '请假', 0);
        count++;
        continue;
      }

      // 90% 正常, 5% 迟到, 3% 早退, 1.5% 迟到+早退, 0.5% 旷工
      const r = rand() * 100;
      let status: string, checkIn: string, checkOut: string, workHours: number;

      if (r < 0.5) {
        // 旷工
        insertAttendance.run(empId, day, null, null, '旷工', 0);
        count++;
        continue;
      } else if (r < 5.5) {
        // 迟到
        status = '迟到';
        const lateMin = randInt(1, 45);
        checkIn = `09:${pad2(lateMin)}`;
        const outH = randInt(18, 19);
        const outM = randInt(0, 30);
        checkOut = `${outH}:${pad2(outM)}`;
        const inMinutes = 9 * 60 + lateMin;
        const outMinutes = outH * 60 + outM;
        workHours = parseFloat(((outMinutes - inMinutes) / 60).toFixed(1));
      } else if (r < 8.5) {
        // 早退
        status = '早退';
        const inH = rand() < 0.7 ? 8 : 9;
        const inM = inH === 8 ? randInt(10, 59) : 0;
        checkIn = `${inH}:${pad2(inM)}`;
        const earlyMin = randInt(10, 50);
        checkOut = `17:${pad2(60 - earlyMin > 0 ? 60 - earlyMin : 1)}`;
        const inMinutes = inH * 60 + inM;
        const outMinutes = 17 * 60 + (60 - earlyMin > 0 ? 60 - earlyMin : 1);
        workHours = parseFloat(((outMinutes - inMinutes) / 60).toFixed(1));
      } else if (r < 10) {
        // 迟到 + 早退
        status = '迟到';
        const lateMin = randInt(5, 30);
        checkIn = `09:${pad2(lateMin)}`;
        const earlyMin = randInt(20, 45);
        checkOut = `17:${pad2(60 - earlyMin)}`;
        const inMinutes = 9 * 60 + lateMin;
        const outMinutes = 17 * 60 + (60 - earlyMin);
        workHours = parseFloat(((outMinutes - inMinutes) / 60).toFixed(1));
      } else {
        // 正常
        status = '正常';
        const inH = rand() < 0.65 ? 8 : 9;
        const inM = inH === 8 ? randInt(15, 59) : randInt(0, 5);
        checkIn = `${inH}:${pad2(inM)}`;
        const outH = rand() < 0.7 ? 18 : 19;
        const outM = randInt(0, 59);
        checkOut = `${outH}:${pad2(outM)}`;
        const inMinutes = inH * 60 + inM;
        const outMinutes = outH * 60 + outM;
        workHours = parseFloat(((outMinutes - inMinutes) / 60).toFixed(1));
      }

      insertAttendance.run(empId, day, checkIn, checkOut, status, workHours);
      count++;
    }
  }
  return count;
});
const attendanceCount = insertAttendanceBatch();
console.log(`  → ${attendanceCount} 条考勤记录`);

// ========== 10. 绩效数据 (2024-Q1 ~ 2025-Q4) ==========
console.log('[Seed] 插入绩效记录...');
const insertPerf = db.prepare(
  'INSERT INTO performance (employee_id, period, kpi_score, rating, bonus, review_by, comment) VALUES (?, ?, ?, ?, ?, ?, ?)'
);

const perfComments = [
  '表现优秀，超额完成目标', '工作认真负责，团队协作良好', '业务能力突出，带领团队攻坚克难',
  '按时完成各项任务，质量稳定', '积极主动，学习能力强', '需要提升工作效率',
  '业绩达标，继续保持', '沟通能力有待加强', '技术创新能力突出，多次提出优化方案',
  '客户满意度高，获得好评', '基础工作扎实，但缺乏创新', '需加强专业能力学习',
];

const ratingDistribution = [
  { rating: 'S', minScore: 90, maxScore: 100, bonusMultiplier: 2.0 },
  { rating: 'A', minScore: 80, maxScore: 89, bonusMultiplier: 1.5 },
  { rating: 'B', minScore: 65, maxScore: 79, bonusMultiplier: 1.0 },
  { rating: 'C', minScore: 50, maxScore: 64, bonusMultiplier: 0.5 },
  { rating: 'D', minScore: 30, maxScore: 49, bonusMultiplier: 0 },
];

const insertPerfBatch = db.transaction(() => {
  const quarters = ['2024-Q1', '2024-Q2', '2024-Q3', '2024-Q4', '2025-Q1', '2025-Q2', '2025-Q3', '2025-Q4'];
  let count = 0;
  for (const empId of activeEmployeeIds) {
    const empIdx = allEmployeeIds.indexOf(empId);
    // 大部分员工从 2024-Q1 开始有绩效（入职工早的）
    for (const quarter of quarters) {
      const qYear = parseInt(quarter.split('-')[0]);
      // 跳过入职前的季度（简化：假设员工 id < 30 的在 2023 前入职）
      if (empIdx >= 30 && qYear === 2024 && parseInt(quarter.split('Q')[1]) <= 2) continue;

      // 随机决定是否有此季度绩效（85% 概率有）
      if (rand() > 0.85) continue;

      // 评级分布：S(5%), A(20%), B(50%), C(20%), D(5%)
      const rr = rand() * 100;
      let rd: typeof ratingDistribution[0];
      if (rr < 5) rd = ratingDistribution[0];
      else if (rr < 25) rd = ratingDistribution[1];
      else if (rr < 75) rd = ratingDistribution[2];
      else if (rr < 95) rd = ratingDistribution[3];
      else rd = ratingDistribution[4];

      const score = randInt(rd.minScore, rd.maxScore);
      const empSalary = db.prepare('SELECT salary FROM employees WHERE id = ?').get(empId) as any;
      const bonus = Math.round((empSalary?.salary || 10000) * rd.bonusMultiplier / 4); // 季度奖金 = 月薪 × 系数 / 4
      const comment = pick(perfComments);
      const reviewerId = pick(activeEmployeeIds.slice(0, 15)); // 前面的人当评审人

      insertPerf.run(empId, quarter, score, rd.rating, bonus, reviewerId, comment);
      count++;
    }
  }
  return count;
});
const perfCount = insertPerfBatch();
console.log(`  → ${perfCount} 条绩效记录`);

// ========== 11. 库存流水 (~3000) ==========
console.log('[Seed] 插入库存流水...');
const insertInvLog = db.prepare(
  'INSERT INTO inventory_logs (product_id, type, quantity, reference, operator, created_at) VALUES (?, ?, ?, ?, ?, ?)'
);

const insertInvLogBatch = db.transaction(() => {
  let count = 0;
  // 入库记录：每个产品 3-8 次入库
  for (let prodIdx = 0; prodIdx < productsData.length; prodIdx++) {
    const productId = prodIdx + 1;
    const inCount = randInt(3, 8);
    for (let i = 0; i < inCount; i++) {
      const year = randInt(2023, 2025);
      const month = randInt(1, 12);
      const day = randInt(1, 28);
      const qty = randInt(50, 500);
      const ref = `RK${year}${pad2(month)}${pad2(randInt(1, 999))}`;
      const operator = pick(activeEmployeeIds.slice(0, 30)).toString();
      insertInvLog.run(productId, '入库', qty, ref, operator, `${year}-${pad2(month)}-${pad2(day)} 10:00:00`);
      count++;
    }
  }
  // 出库记录：关联部分订单
  const outOrderIds = allOrderIds.slice(0, Math.min(200, allOrderIds.length));
  for (const orderId of outOrderIds) {
    const items = db.prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?').all(orderId) as any[];
    const orderInfo = db.prepare('SELECT order_date FROM orders WHERE id = ?').get(orderId) as any;
    for (const item of items) {
      const ref = `CK-ORDER${orderId}`;
      const operator = pick(activeEmployeeIds.slice(0, 20)).toString();
      const createdAt = orderInfo ? `${orderInfo.order_date} 14:00:00` : '2024-06-01 14:00:00';
      insertInvLog.run(item.product_id, '出库', -item.quantity, ref, operator, createdAt);
      count++;
    }
  }
  // 盘点调整记录
  for (let i = 0; i < 50; i++) {
    const productId = randInt(1, productsData.length);
    const qty = randInt(-20, 20);
    if (qty === 0) continue;
    const ref = `PD2025${pad2(randInt(1, 99))}`;
    const operator = pick(activeEmployeeIds.slice(0, 15)).toString();
    insertInvLog.run(productId, '盘点调整', qty, ref, operator, `2025-${pad2(randInt(1, 12))}-${pad2(randInt(1, 28))} 16:00:00`);
    count++;
  }
  return count;
});
const invLogCount = insertInvLogBatch();
console.log(`  → ${invLogCount} 条库存流水`);

// ========== 12. 创建索引 ==========
console.log('[Seed] 创建索引...');
db.exec(`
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

// 启用外键
db.pragma('foreign_keys = ON');

// 验证
const stats = {
  departments: (db.prepare('SELECT COUNT(*) as c FROM departments').get() as any).c,
  employees: (db.prepare('SELECT COUNT(*) as c FROM employees').get() as any).c,
  suppliers: (db.prepare('SELECT COUNT(*) as c FROM suppliers').get() as any).c,
  products: (db.prepare('SELECT COUNT(*) as c FROM products').get() as any).c,
  customers: (db.prepare('SELECT COUNT(*) as c FROM customers').get() as any).c,
  contracts: (db.prepare('SELECT COUNT(*) as c FROM contracts').get() as any).c,
  orders: (db.prepare('SELECT COUNT(*) as c FROM orders').get() as any).c,
  order_items: (db.prepare('SELECT COUNT(*) as c FROM order_items').get() as any).c,
  attendance: (db.prepare('SELECT COUNT(*) as c FROM attendance').get() as any).c,
  performance: (db.prepare('SELECT COUNT(*) as c FROM performance').get() as any).c,
  leave_requests: (db.prepare('SELECT COUNT(*) as c FROM leave_requests').get() as any).c,
  inventory_logs: (db.prepare('SELECT COUNT(*) as c FROM inventory_logs').get() as any).c,
};

console.log('\n[Seed] ===== 数据生成完成 =====');
for (const [table, count] of Object.entries(stats)) {
  console.log(`  ${table}: ${count} 条`);
}

const dbSize = fs.statSync(dbPath).size;
console.log(`\n数据库大小: ${(dbSize / 1024 / 1024).toFixed(2)} MB`);
console.log(`数据库路径: ${dbPath}`);

db.close();
