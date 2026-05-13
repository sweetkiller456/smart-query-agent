import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import * as businessDb from './businessDb.js';

/**
 * Tool 1: Schema 探索工具
 * 让 Agent 了解数据库的结构
 */
export const schemaExploreTool = new DynamicStructuredTool({
  name: 'explore_schema',
  description: '探索数据库的表结构和字段信息。当不确定数据库中有哪些表或字段时使用此工具。可以选择获取完整的 Schema 描述，或只查看特定表的字段信息。',
  schema: z.object({
    table_name: z.string().optional().describe('要查看的表名。如果不提供，则返回所有表的概览信息。'),
  }),
  func: async ({ table_name }) => {
    try {
      if (table_name) {
        // 获取特定表的字段信息
        const tableInfo = businessDb.getTableInfo(table_name);
        if (tableInfo.length === 0) {
          return `表 '${table_name}' 不存在或没有字段。`;
        }
        let result = `表 ${table_name} 的字段信息:\n`;
        for (const col of tableInfo) {
          result += `  - ${col.column} (${col.type})${col.isPk ? ' PRIMARY KEY' : ''}${col.nullable ? '' : ' NOT NULL'}${col.defaultVal ? ` DEFAULT ${col.defaultVal}` : ''}\n`;
        }
        return result;
      } else {
        // 获取完整的 Schema 描述
        return businessDb.getSchemaDescription();
      }
    } catch (error: any) {
      return `探索 Schema 时出错: ${error.message}`;
    }
  },
});

/**
 * Tool 2: SQL 查询工具
 * 让 Agent 能够执行安全的 SQL 查询
 */
export const sqlQueryTool = new DynamicStructuredTool({
  name: 'execute_sql',
  description: '执行 SQL 查询语句并返回结果。只允许 SELECT 查询，自动限制返回行数。当需要查询具体数据时使用此工具。请确保 SQL 语法正确，表名和字段名与 Schema 一致。',
  schema: z.object({
    sql: z.string().describe('要执行的 SQL SELECT 查询语句。只允许 SELECT 查询。'),
  }),
  func: async ({ sql }) => {
    try {
      const result = businessDb.executeQuery(sql);
      
      if (result.rowCount === 0) {
        return '查询结果为空，没有匹配的数据。';
      }

      // 格式化结果为表格形式
      let output = `查询返回 ${result.rowCount} 行数据${result.truncated ? '（结果已截断）' : ''}:\n\n`;
      
      // 表头
      output += '| ' + result.columns.join(' | ') + ' |\n';
      output += '| ' + result.columns.map(() => '---').join(' | ') + ' |\n';
      
      // 数据行
      for (const row of result.rows) {
        output += '| ' + row.map(cell => {
          if (cell === null || cell === undefined) return 'NULL';
          if (typeof cell === 'number') return cell.toLocaleString();
          return String(cell);
        }).join(' | ') + ' |\n';
      }

      return output;
    } catch (error: any) {
      return `SQL 查询出错: ${error.message}。请检查 SQL 语法是否正确，表名和字段名是否与 Schema 一致。`;
    }
  },
});

/**
 * Tool 3: RAG 知识库搜索工具
 * 使用关键词匹配检索业务术语和常用查询模式
 */
export const ragSearchTool = new DynamicStructuredTool({
  name: 'search_knowledge',
  description: '搜索业务知识库，查找业务术语解释、常用查询模式和数据分析经验。当遇到不熟悉的业务术语、不确定如何构建查询、或需要数据分析参考时使用此工具。',
  schema: z.object({
    query: z.string().describe('搜索关键词或问题，例如"毛利率"、"客户等级"、"销售趋势"'),
  }),
  func: async ({ query }) => {
    const knowledgeBase = getKnowledgeBase();
    const results: { term: string; content: string; score: number }[] = [];
    
    const queryLower = query.toLowerCase();
    const queryWords = queryLower.split(/\s+/).filter(w => w.length > 0);

    for (const entry of knowledgeBase) {
      let score = 0;
      const termLower = entry.term.toLowerCase();
      const contentLower = entry.content.toLowerCase();

      // 精确匹配术语名
      if (termLower === queryLower) {
        score += 10;
      }
      // 术语名包含查询词
      if (termLower.includes(queryLower) || queryLower.includes(termLower)) {
        score += 5;
      }
      // 每个关键词匹配
      for (const word of queryWords) {
        if (termLower.includes(word)) score += 3;
        if (contentLower.includes(word)) score += 1;
      }
      // 术语别名匹配
      if (entry.aliases) {
        for (const alias of entry.aliases) {
          if (alias.toLowerCase().includes(queryLower) || queryLower.includes(alias.toLowerCase())) {
            score += 4;
          }
        }
      }

      if (score > 0) {
        results.push({ term: entry.term, content: entry.content, score });
      }
    }

    if (results.length === 0) {
      return `未找到与"${query}"相关的业务知识。请尝试其他关键词，或直接使用 explore_schema 工具查看数据库结构。`;
    }

    // 按相关度排序，返回前 3 条
    results.sort((a, b) => b.score - a.score);
    const topResults = results.slice(0, 3);

    let output = `找到 ${results.length} 条相关知识（展示前 ${topResults.length} 条）:\n\n`;
    for (const r of topResults) {
      output += `【${r.term}】\n${r.content}\n\n`;
    }
    return output;
  },
});

// ===== RAG 知识库数据 =====
interface KnowledgeEntry {
  term: string;
  aliases?: string[];
  content: string;
}

function getKnowledgeBase(): KnowledgeEntry[] {
  return [
    {
      term: '毛利率',
      aliases: ['利润率', '毛利'],
      content: `毛利率 = (销售额 - 成本) / 销售额 × 100%
在数据库中计算：使用 products 表的 price（售价）和 cost（成本）字段
SQL 示例: SELECT name, price, cost, ROUND((price - cost) / price * 100, 2) AS gross_margin_pct FROM products
注意：毛利率越高，说明产品盈利能力越强。一般科技产品毛利率在 40%-60% 较健康。`,
    },
    {
      term: '客户等级',
      aliases: ['VIP', '客户分类', '客户级别'],
      content: `客户等级（level）分为：VIP、高级、普通 三个级别
- VIP: 核心大客户，通常采购量大，需要优先服务
- 高级: 重要客户，有稳定合作
- 普通: 一般客户，采购量较小
SQL: SELECT level, COUNT(*) as count FROM customers GROUP BY level
业务建议: 可按客户等级分析销售贡献，VIP 客户通常贡献 60%+ 的收入。`,
    },
    {
      term: '销售趋势',
      aliases: ['销售分析', '订单趋势', '月度销售'],
      content: `分析销售趋势通常按月/季度统计订单金额
SQL 示例: 
SELECT strftime('%Y-%m', order_date) AS month, COUNT(*) AS order_count, SUM(total_amount) AS total_sales
FROM orders WHERE status != '已取消'
GROUP BY month ORDER BY month
注意：需排除"已取消"的订单。关注环比增长率 = (本月 - 上月) / 上月 × 100%`,
    },
    {
      term: '员工薪酬分析',
      aliases: ['薪资', '工资', '薪酬', '收入分析'],
      content: `员工薪酬在 employees 表的 salary 字段（月薪）
常见分析：部门平均薪资、薪资范围、最高/最低薪资
SQL 示例: SELECT d.name AS department, AVG(e.salary) AS avg_salary, MIN(e.salary) AS min_salary, MAX(e.salary) AS max_salary, COUNT(*) AS employee_count FROM employees e JOIN departments d ON e.department_id = d.id WHERE e.status = '在职' GROUP BY d.name ORDER BY avg_salary DESC
注意：只统计 status='在职' 的员工。`,
    },
    {
      term: '库存分析',
      aliases: ['库存', '库存周转', '缺货'],
      content: `库存分析关注产品的库存量（stock）和状态（status）
- stock > 0 且 status='在售': 正常销售
- stock = 0 或 status='缺货': 需要补货
- status='下架': 已停止销售
SQL 示例: SELECT name, category, stock, status FROM products WHERE stock < 100 AND status = '在售' ORDER BY stock ASC
业务建议: 低于安全库存（如 100）的产品需要及时补货。`,
    },
    {
      term: '订单状态',
      aliases: ['订单状态', '待处理', '已完成'],
      content: `订单状态（status）包括：已完成、待发货、处理中、已取消
- 已完成: 订单已交付
- 待发货: 已确认，等待发货
- 处理中: 正在处理
- 已取消: 订单被取消（不计入有效销售）
SQL: SELECT status, COUNT(*) as count, SUM(total_amount) as total FROM orders GROUP BY status`,
    },
    {
      term: '产品分类',
      aliases: ['品类', '产品类别', 'category'],
      content: `产品分类（category）包括：智能穿戴、音频设备、电脑设备、智能家居、外设配件、配件、影音设备
SQL: SELECT category, COUNT(*) as product_count, AVG(price) as avg_price FROM products WHERE status='在售' GROUP BY category ORDER BY product_count DESC
各分类的典型价格区间：智能穿戴(299-2999)、音频设备(899-1599)、电脑设备(1999-8999)`,
    },
    {
      term: '客单价',
      aliases: ['平均订单金额', 'ARPU'],
      content: `客单价 = 总销售额 / 订单数量
SQL: SELECT COUNT(*) AS order_count, SUM(total_amount) AS total_sales, ROUND(SUM(total_amount) / COUNT(*), 2) AS avg_order_value FROM orders WHERE status != '已取消'
分客户等级: SELECT c.level, COUNT(*) AS orders, ROUND(SUM(o.total_amount) / COUNT(*), 2) AS avg_order_value FROM orders o JOIN customers c ON o.customer_id = c.id WHERE o.status != '已取消' GROUP BY c.level`,
    },
    {
      term: '部门预算执行',
      aliases: ['预算', '部门开支'],
      content: `部门预算在 departments 表的 budget 字段
可结合员工薪资总额来分析预算使用情况
SQL: SELECT d.name, d.budget, SUM(e.salary * 12) AS annual_salary_cost, ROUND(SUM(e.salary * 12) / d.budget * 100, 2) AS budget_usage_pct FROM departments d LEFT JOIN employees e ON d.id = e.department_id AND e.status = '在职' GROUP BY d.id
注意：预算使用率超过 80% 需要关注，超过 100% 说明超支。`,
    },
    {
      term: 'TOP N 排行',
      aliases: ['排名', '排行榜', 'TOP', '销量排行'],
      content: `常见的 TOP N 分析：
1. 销量 TOP 产品: SELECT p.name, SUM(oi.quantity) AS total_qty FROM order_items oi JOIN products p ON oi.product_id = p.id JOIN orders o ON oi.order_id = o.id WHERE o.status != '已取消' GROUP BY p.id ORDER BY total_qty DESC LIMIT 10
2. 销售额 TOP 客户: SELECT c.name, SUM(o.total_amount) AS total FROM orders o JOIN customers c ON o.customer_id = c.id WHERE o.status != '已取消' GROUP BY c.id ORDER BY total DESC LIMIT 10
3. 业绩 TOP 销售: SELECT e.name, COUNT(*) AS order_count, SUM(o.total_amount) AS total_sales FROM orders o JOIN employees e ON o.employee_id = e.id WHERE o.status != '已取消' GROUP BY e.id ORDER BY total_sales DESC LIMIT 10`,
    },
    {
      term: '考勤分析',
      aliases: ['出勤', '打卡', '迟到', '早退', '旷工', '工时'],
      content: `考勤数据在 attendance 表中，每天每名员工一条记录
字段说明：employee_id（员工）、date（日期）、check_in（上班打卡）、check_out（下班打卡）、status（正常/迟到/早退/旷工/请假）、work_hours（工时）
常见分析：
- 部门出勤率: SELECT d.name, COUNT(CASE WHEN a.status='正常' THEN 1 END) AS normal, COUNT(*) AS total, ROUND(COUNT(CASE WHEN a.status='正常' THEN 1 END)*100.0/COUNT(*),1) AS rate FROM attendance a JOIN employees e ON a.employee_id=e.id JOIN departments d ON e.department_id=d.id GROUP BY d.name
- 月度迟到统计: SELECT e.name, COUNT(*) AS late_count FROM attendance a JOIN employees e ON a.employee_id=e.id WHERE a.status='迟到' GROUP BY e.id ORDER BY late_count DESC LIMIT 10
- 平均工时: SELECT e.name, ROUND(AVG(a.work_hours),1) AS avg_hours FROM attendance a JOIN employees e ON a.employee_id=e.id WHERE a.work_hours > 0 GROUP BY e.id ORDER BY avg_hours ASC LIMIT 10`,
    },
    {
      term: '绩效考核',
      aliases: ['KPI', '绩效', '评级', '绩效奖金'],
      content: `绩效考核在 performance 表中，每季度每人一条
字段说明：employee_id、period（如"2024-Q1"）、kpi_score（0~100分）、rating（S/A/B/C/D）、bonus（绩效奖金）、review_by（评审人）、comment（评语）
评级含义：S(卓越) / A(优秀) / B(合格) / C(待改进) / D(不合格)
常见分析：
- 部门绩效分布: SELECT d.name, p.rating, COUNT(*) AS count FROM performance p JOIN employees e ON p.employee_id=e.id JOIN departments d ON e.department_id=d.id GROUP BY d.name, p.rating
- 高绩效员工: SELECT e.name, d.name AS dept, p.kpi_score, p.bonus FROM performance p JOIN employees e ON p.employee_id=e.id JOIN departments d ON e.department_id=d.id WHERE p.rating='S' ORDER BY p.kpi_score DESC
- 季度绩效趋势: SELECT period, ROUND(AVG(kpi_score),1) AS avg_score FROM performance GROUP BY period ORDER BY period`,
    },
    {
      term: '合同管理',
      aliases: ['合同', '签约', '合同金额', '到期'],
      content: `客户合同在 contracts 表中
字段说明：customer_id（客户）、contract_no（合同编号）、amount（合同金额）、start_date/end_date（有效期）、status（执行中/已完成/已终止）、sign_employee_id（签约负责人）
常见分析：
- 合同总额: SELECT SUM(amount) AS total FROM contracts WHERE status='执行中'
- 即将到期合同: SELECT c.name, ct.contract_no, ct.end_date, ct.amount FROM contracts ct JOIN customers c ON ct.customer_id=c.id WHERE ct.status='执行中' AND ct.end_date <= date('now', '+30 days') ORDER BY ct.end_date
- 客户合同统计: SELECT c.name, c.level, COUNT(ct.id) AS contract_count, SUM(ct.amount) AS total_amount FROM contracts ct JOIN customers c ON ct.customer_id=c.id GROUP BY c.id ORDER BY total_amount DESC LIMIT 10`,
    },
    {
      term: '供应商管理',
      aliases: ['供应商', '供货商', '采购', '合作'],
      content: `供应商在 suppliers 表中，产品通过 supplier_id 关联
字段说明：name、contact、phone、city、category（品类）、cooperation_start（合作开始时间）、rating（1~5星）、status（合作中/暂停/终止）
常见分析：
- 供应商评级分布: SELECT rating, COUNT(*) AS count FROM suppliers GROUP BY rating ORDER BY rating DESC
- 各品类供应商: SELECT category, COUNT(*) AS count FROM suppliers WHERE status='合作中' GROUP BY category
- 供应商产品数量: SELECT s.name, COUNT(p.id) AS product_count FROM suppliers s LEFT JOIN products p ON s.id=p.supplier_id GROUP BY s.id ORDER BY product_count DESC`,
    },
    {
      term: '库存流水',
      aliases: ['入库', '出库', '盘点', '库存变动'],
      content: `库存流水在 inventory_logs 表中，记录所有库存变动
字段说明：product_id、type（入库/出库/盘点调整）、quantity（变动数量，正数入库负数出库）、reference（关联单号）、operator（操作人）、created_at
常见分析：
- 产品出入库统计: SELECT p.name, SUM(CASE WHEN il.type='入库' THEN il.quantity ELSE 0 END) AS total_in, SUM(CASE WHEN il.type='出库' THEN ABS(il.quantity) ELSE 0 END) AS total_out FROM inventory_logs il JOIN products p ON il.product_id=p.id GROUP BY p.id ORDER BY total_out DESC LIMIT 10
- 月度入库趋势: SELECT strftime('%Y-%m', il.created_at) AS month, SUM(CASE WHEN il.type='入库' THEN il.quantity ELSE 0 END) AS inbound FROM inventory_logs il GROUP BY month ORDER BY month`,
    },
  ];
}

export const allTools = [schemaExploreTool, sqlQueryTool, ragSearchTool];
