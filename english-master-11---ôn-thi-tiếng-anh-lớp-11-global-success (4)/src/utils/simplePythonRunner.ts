/**
 * Client-side Educational Python Runner (Grades 8, 9, 11, 12)
 * Supports beginner Python + Data Connection teaching demos:
 * - print, variables, arithmetic, f-strings, lists, tuples, dicts
 * - len/range/sum/min/max/str/int/float/round
 * - if/elif/else, for/while loops, def/return, try/except
 * - Educational sandbox modules: sqlite3 (in-memory DB), json, csv
 */

export interface PythonRunResult {
  success: boolean;
  outputLines: string[];
  errorMessage?: string;
  errorLine?: number;
}

type PyDict = { __pyDict: true; data: Record<string, PyValue> };
type PyDbConn = { __pyDbConn: true; dbName: string; closed: boolean; committed: boolean };
type PyDbCursor = { __pyDbCursor: true; conn: PyDbConn; lastRows: PyValue[] };
type PyModuleRef = { __pyModule: 'sqlite3' | 'json' | 'csv' };

type PyValue =
  | string
  | number
  | boolean
  | null
  | PyValue[]
  | PyDict
  | PyDbConn
  | PyDbCursor
  | PyModuleRef;

interface PyFunction {
  params: string[];
  body: CodeLine[];
}

interface CodeLine {
  lineNumber: number;
  indent: number;
  raw: string;
}

class ReturnSignal {
  value: PyValue;
  constructor(value: PyValue) {
    this.value = value;
  }
}

const MAX_STEPS = 800;

function isPyDict(v: PyValue): v is PyDict {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v) && (v as PyDict).__pyDict);
}

function isPyDbConn(v: PyValue): v is PyDbConn {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v) && (v as PyDbConn).__pyDbConn);
}

function isPyDbCursor(v: PyValue): v is PyDbCursor {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v) && (v as PyDbCursor).__pyDbCursor);
}

function isPyModule(v: PyValue): v is PyModuleRef {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v) && '__pyModule' in (v as any));
}

function toPlainJs(val: PyValue): any {
  if (val === null || val === undefined) return null;
  if (Array.isArray(val)) return val.map(toPlainJs);
  if (isPyDict(val)) {
    const obj: Record<string, any> = {};
    Object.entries(val.data).forEach(([k, v]) => {
      obj[k] = toPlainJs(v);
    });
    return obj;
  }
  return val;
}

function fromPlainJs(val: any): PyValue {
  if (val === null || val === undefined) return null;
  if (Array.isArray(val)) return val.map(fromPlainJs);
  if (typeof val === 'object') {
    const data: Record<string, PyValue> = {};
    Object.entries(val).forEach(([k, v]) => {
      data[k] = fromPlainJs(v);
    });
    return { __pyDict: true, data };
  }
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') return val;
  return String(val);
}

function formatPyValue(val: PyValue): string {
  if (val === null || val === undefined) return 'None';
  if (typeof val === 'boolean') return val ? 'True' : 'False';
  if (Array.isArray(val)) {
    return `[${val.map((v) => (typeof v === 'string' ? `'${v}'` : formatPyValue(v))).join(', ')}]`;
  }
  if (isPyDict(val)) {
    const entries = Object.entries(val.data).map(
      ([k, v]) => `'${k}': ${typeof v === 'string' ? `'${v}'` : formatPyValue(v)}`
    );
    return `{${entries.join(', ')}}`;
  }
  if (isPyDbConn(val)) {
    return `<sqlite3.Connection db='${val.dbName}' open=${!val.closed}>`;
  }
  if (isPyDbCursor(val)) {
    return `<sqlite3.Cursor rows=${val.lastRows.length}>`;
  }
  if (isPyModule(val)) {
    return `<module '${val.__pyModule}'>`;
  }
  return String(val);
}

function splitTopLevelArgs(input: string, delimiter = ','): string[] {
  const parts: string[] = [];
  let cur = '';
  let quote: '"' | "'" | null = null;
  let parenDepth = 0;
  let bracketDepth = 0;
  let braceDepth = 0;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      cur += ch;
      if (ch === '\\' && i + 1 < input.length) {
        cur += input[++i];
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }

    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '(') parenDepth++;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === '[') bracketDepth++;
    else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
    else if (ch === '{') braceDepth++;
    else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);

    if (ch === delimiter && parenDepth === 0 && bracketDepth === 0 && braceDepth === 0) {
      if (cur.trim().length > 0) parts.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim().length > 0) parts.push(cur.trim());
  return parts;
}

function splitTopLevelPair(input: string, delimiter = ':'): [string, string] | null {
  let quote: '"' | "'" | null = null;
  let parenDepth = 0;
  let bracketDepth = 0;
  let braceDepth = 0;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(') parenDepth++;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === '[') bracketDepth++;
    else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
    else if (ch === '{') braceDepth++;
    else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);

    if (ch === delimiter && parenDepth === 0 && bracketDepth === 0 && braceDepth === 0) {
      return [input.slice(0, i).trim(), input.slice(i + 1).trim()];
    }
  }
  return null;
}

function stripInlineComment(line: string): string {
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
    } else {
      if (ch === '"' || ch === "'") quote = ch;
      else if (ch === '#') return line.slice(0, i);
    }
  }
  return line;
}

function preprocessLines(code: string): CodeLine[] {
  const rawLines = code.replace(/\r\n/g, '\n').split('\n');
  const out: CodeLine[] = [];
  rawLines.forEach((line, idx) => {
    const noComment = stripInlineComment(line);
    if (!noComment.trim()) return;
    const expanded = noComment.replace(/\t/g, '    ');
    const indent = expanded.search(/\S/);
    out.push({
      lineNumber: idx + 1,
      indent: indent < 0 ? 0 : indent,
      raw: expanded.trim(),
    });
  });
  return out;
}

function isBalancedWrapping(expr: string, openChar: string, closeChar: string): boolean {
  if (!expr.startsWith(openChar) || !expr.endsWith(closeChar)) return false;
  let quote: '"' | "'" | null = null;
  let depth = 0;
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (quote) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === openChar) depth++;
    else if (ch === closeChar) {
      depth--;
      if (depth === 0 && i < expr.length - 1) return false;
    }
  }
  return depth === 0;
}

function findTopLevelOperator(expr: string, ops: string[]): { idx: number; op: string } | null {
  let quote: '"' | "'" | null = null;
  let parenDepth = 0;
  let bracketDepth = 0;
  let braceDepth = 0;
  let match: { idx: number; op: string } | null = null;

  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (quote) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(') parenDepth++;
    else if (ch === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (ch === '[') bracketDepth++;
    else if (ch === ']') bracketDepth = Math.max(0, bracketDepth - 1);
    else if (ch === '{') braceDepth++;
    else if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);

    if (parenDepth !== 0 || bracketDepth !== 0 || braceDepth !== 0) continue;

    for (const op of ops) {
      if (expr.slice(i, i + op.length) === op) {
        if (/^[a-z]/.test(op)) {
          const prev = i > 0 ? expr[i - 1] : ' ';
          const next = i + op.length < expr.length ? expr[i + op.length] : ' ';
          if (!/\s|\)/.test(prev) || !/\s|\(/.test(next)) continue;
        }
        if ((op === '+' || op === '-') && i === 0) continue;
        if ((op === '+' || op === '-') && /[+\-*/%(,=<>!]\s*$/.test(expr.slice(0, i))) continue;
        if (op === '<' || op === '>') {
          if (expr[i + 1] === '=') continue;
        }
        if (op === '*' && expr[i + 1] === '*') continue;
        if (op === '/' && expr[i + 1] === '/') continue;
        if (op === '*' && i > 0 && expr[i - 1] === '*') continue;
        if (op === '/' && i > 0 && expr[i - 1] === '/') continue;

        match = { idx: i, op };
      }
    }
  }
  return match;
}

interface MockDbRow {
  id: number;
  name: string;
  grade: number;
  score: number;
}

export function runSimplePython(code: string): PythonRunResult {
  const lines = preprocessLines(code);
  const outputLines: string[] = [];
  const globalScope: Record<string, PyValue> = {};
  const functions: Record<string, PyFunction> = {};
  let steps = 0;

  // In-memory educational DB table for sqlite3 connection teaching demos
  const dbRows: MockDbRow[] = [
    { id: 1, name: 'Minh Quan', grade: 11, score: 9.5 },
    { id: 2, name: 'Lan Anh', grade: 8, score: 8.5 },
    { id: 3, name: 'Gia Huy', grade: 9, score: 9.0 },
    { id: 4, name: 'Bao Ngoc', grade: 12, score: 9.8 },
  ];

  const rowToPyDict = (row: MockDbRow): PyDict => ({
    __pyDict: true,
    data: {
      id: row.id,
      name: row.name,
      grade: row.grade,
      score: row.score,
    },
  });

  const evalExpr = (rawExpr: string, scope: Record<string, PyValue>): PyValue => {
    const expr = rawExpr.trim();
    if (!expr) return null;

    // Parentheses or Tuple literal: (a, b) or (a,)
    if (isBalancedWrapping(expr, '(', ')')) {
      const inner = expr.slice(1, -1).trim();
      const topParts = splitTopLevelArgs(inner, ',');
      if (topParts.length > 1 || inner.endsWith(',')) {
        return topParts.map((item) => evalExpr(item, scope));
      }
      return evalExpr(inner, scope);
    }

    // f-string: f"..." or f'...'
    if (
      (expr.startsWith('f"') && expr.endsWith('"') && isBalancedWrapping(expr.slice(1), '"', '"')) ||
      (expr.startsWith("f'") && expr.endsWith("'") && isBalancedWrapping(expr.slice(1), "'", "'"))
    ) {
      const inner = expr.slice(2, -1);
      return inner.replace(/\{([^}]+)\}/g, (_, codeInside) =>
        formatPyValue(evalExpr(codeInside, scope))
      );
    }

    // String literal
    if (
      (expr.startsWith('"') && expr.endsWith('"') && isBalancedWrapping(expr, '"', '"')) ||
      (expr.startsWith("'") && expr.endsWith("'") && isBalancedWrapping(expr, "'", "'"))
    ) {
      return expr.slice(1, -1).replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\"/g, '"').replace(/\\'/g, "'");
    }

    // List literal
    if (isBalancedWrapping(expr, '[', ']')) {
      const inner = expr.slice(1, -1).trim();
      if (!inner) return [];
      return splitTopLevelArgs(inner, ',').map((item) => evalExpr(item, scope));
    }

    // Dict literal: {"name": "Quan", "grade": 11}
    if (isBalancedWrapping(expr, '{', '}')) {
      const inner = expr.slice(1, -1).trim();
      const data: Record<string, PyValue> = {};
      if (!inner) return { __pyDict: true, data };
      for (const pair of splitTopLevelArgs(inner, ',')) {
        const kv = splitTopLevelPair(pair, ':');
        if (!kv) throw new Error(`Invalid dictionary entry: ${pair}`);
        const k = formatPyValue(evalExpr(kv[0], scope));
        data[k] = evalExpr(kv[1], scope);
      }
      return { __pyDict: true, data };
    }

    // Boolean / None / Number literals
    if (expr === 'True') return true;
    if (expr === 'False') return false;
    if (expr === 'None') return null;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);

    // Logical OR
    const orOp = findTopLevelOperator(expr, ['or']);
    if (orOp) {
      const left = evalExpr(expr.slice(0, orOp.idx), scope);
      return Boolean(left) ? left : evalExpr(expr.slice(orOp.idx + 2), scope);
    }

    // Logical AND
    const andOp = findTopLevelOperator(expr, ['and']);
    if (andOp) {
      const left = evalExpr(expr.slice(0, andOp.idx), scope);
      return !Boolean(left) ? left : evalExpr(expr.slice(andOp.idx + 3), scope);
    }

    // Logical NOT
    if (/^not\s+/.test(expr)) {
      return !Boolean(evalExpr(expr.slice(4), scope));
    }

    // Comparisons
    const cmpOp = findTopLevelOperator(expr, ['==', '!=', '<=', '>=', '<', '>', 'not in', 'in']);
    if (cmpOp) {
      const l = evalExpr(expr.slice(0, cmpOp.idx), scope);
      const r = evalExpr(expr.slice(cmpOp.idx + cmpOp.op.length), scope);
      switch (cmpOp.op) {
        case '==':
          return l === r;
        case '!=':
          return l !== r;
        case '<=':
          return Number(l) <= Number(r);
        case '>=':
          return Number(l) >= Number(r);
        case '<':
          return Number(l) < Number(r);
        case '>':
          return Number(l) > Number(r);
        case 'in':
          if (Array.isArray(r)) return r.includes(l);
          if (isPyDict(r)) return formatPyValue(l) in r.data;
          if (typeof r === 'string') return r.includes(String(l));
          return false;
        case 'not in':
          if (Array.isArray(r)) return !r.includes(l);
          if (isPyDict(r)) return !(formatPyValue(l) in r.data);
          if (typeof r === 'string') return !r.includes(String(l));
          return true;
      }
    }

    // Addition / Subtraction
    const addOp = findTopLevelOperator(expr, ['+', '-']);
    if (addOp) {
      const l = evalExpr(expr.slice(0, addOp.idx), scope);
      const r = evalExpr(expr.slice(addOp.idx + 1), scope);
      if (addOp.op === '+') {
        if (Array.isArray(l) && Array.isArray(r)) return [...l, ...r];
        if (typeof l === 'string' || typeof r === 'string') return `${formatPyValue(l)}${formatPyValue(r)}`;
        return Number(l) + Number(r);
      }
      return Number(l) - Number(r);
    }

    // Multiplication / Division / Modulo
    const mulOp = findTopLevelOperator(expr, ['//', '*', '/', '%']);
    if (mulOp) {
      const l = evalExpr(expr.slice(0, mulOp.idx), scope);
      const r = evalExpr(expr.slice(mulOp.idx + mulOp.op.length), scope);
      if (mulOp.op === '*') {
        if (typeof l === 'string' && typeof r === 'number') return l.repeat(Math.max(0, Math.floor(r)));
        if (typeof r === 'string' && typeof l === 'number') return r.repeat(Math.max(0, Math.floor(l)));
        return Number(l) * Number(r);
      }
      if (mulOp.op === '/') {
        if (Number(r) === 0) throw new Error('Division by zero is not allowed.');
        return Number(l) / Number(r);
      }
      if (mulOp.op === '//') {
        if (Number(r) === 0) throw new Error('Division by zero is not allowed.');
        return Math.floor(Number(l) / Number(r));
      }
      if (mulOp.op === '%') {
        return Number(l) % Number(r);
      }
    }

    // Power **
    const powOp = findTopLevelOperator(expr, ['**']);
    if (powOp) {
      const l = evalExpr(expr.slice(0, powOp.idx), scope);
      const r = evalExpr(expr.slice(powOp.idx + 2), scope);
      return Math.pow(Number(l), Number(r));
    }

    // Unary +/-
    if (expr.startsWith('-')) return -Number(evalExpr(expr.slice(1), scope));
    if (expr.startsWith('+')) return Number(evalExpr(expr.slice(1), scope));

    // Indexing e.g. rows[0], student["name"]
    const indexMatch = expr.match(/^([A-Za-z_]\w*(?:\[[^\]]+\])?)\[([^\]]+)\]$/);
    if (indexMatch) {
      const target = evalExpr(indexMatch[1], scope);
      const keyVal = evalExpr(indexMatch[2], scope);
      if (Array.isArray(target)) {
        const idx = Math.trunc(Number(keyVal));
        const realIdx = idx < 0 ? target.length + idx : idx;
        if (realIdx < 0 || realIdx >= target.length) throw new Error(`Index ${idx} out of range.`);
        return target[realIdx];
      }
      if (isPyDict(target)) {
        const keyStr = formatPyValue(keyVal);
        if (!(keyStr in target.data)) {
          throw new Error(`KeyError: '${keyStr}'`);
        }
        return target.data[keyStr];
      }
      if (typeof target === 'string') {
        const idx = Math.trunc(Number(keyVal));
        const realIdx = idx < 0 ? target.length + idx : idx;
        return target[realIdx] ?? '';
      }
    }

    // Method call e.g. conn.cursor(), cursor.execute(...), json.loads(...), row.get(...)
    const methodMatch = expr.match(/^(.+?)\.([A-Za-z_]\w*)\((.*)\)$/);
    if (methodMatch && !methodMatch[1].includes('(') || (methodMatch && isBalancedMethodTarget(methodMatch[1]))) {
      const target = evalExpr(methodMatch[1], scope);
      const method = methodMatch[2];
      const args = methodMatch[3].trim()
        ? splitTopLevelArgs(methodMatch[3]).map((a) => evalExpr(a, scope))
        : [];

      // Built-in sqlite3 module
      if (isPyModule(target) && target.__pyModule === 'sqlite3') {
        if (method === 'connect') {
          const dbName = formatPyValue(args[0] ?? 'english_master.db');
          if (!dbName || dbName.includes('error')) {
            throw new Error(`sqlite3.OperationalError: unable to open database '${dbName}'`);
          }
          return { __pyDbConn: true, dbName, closed: false, committed: true };
        }
      }

      // Built-in json module
      if (isPyModule(target) && target.__pyModule === 'json') {
        if (method === 'loads') {
          const rawStr = String(args[0] ?? '{}');
          try {
            return fromPlainJs(JSON.parse(rawStr));
          } catch {
            throw new Error('json.JSONDecodeError: Invalid JSON format.');
          }
        }
        if (method === 'dumps') {
          return JSON.stringify(toPlainJs(args[0] ?? null));
        }
      }

      // Built-in csv module
      if (isPyModule(target) && target.__pyModule === 'csv') {
        if (method === 'reader') {
          const rawLines = Array.isArray(args[0]) ? args[0] : [];
          return rawLines.map((line) => String(line).split(',').map((c) => c.trim()));
        }
      }

      // sqlite3.Connection methods
      if (isPyDbConn(target)) {
        if (method === 'cursor') {
          if (target.closed) throw new Error('ProgrammingError: Cannot operate on a closed database.');
          return { __pyDbCursor: true, conn: target, lastRows: [] };
        }
        if (method === 'commit') {
          target.committed = true;
          return null;
        }
        if (method === 'close') {
          target.closed = true;
          return null;
        }
      }

      // sqlite3.Cursor methods
      if (isPyDbCursor(target)) {
        if (target.conn.closed) {
          throw new Error('ProgrammingError: Cannot execute query on a closed connection.');
        }
        if (method === 'execute') {
          const sql = String(args[0] ?? '').trim();
          const sqlUpper = sql.toUpperCase();
          const params = Array.isArray(args[1]) ? args[1] : args.slice(1);

          if (sqlUpper.startsWith('SELECT')) {
            if (sqlUpper.includes('WHERE') && sqlUpper.includes('GRADE') && params.length > 0) {
              const targetGrade = Number(params[0]);
              target.lastRows = dbRows.filter((r) => r.grade === targetGrade).map(rowToPyDict);
            } else {
              target.lastRows = dbRows.map(rowToPyDict);
            }
            return target;
          }
          if (sqlUpper.startsWith('INSERT')) {
            const name = String(params[0] ?? 'New Student');
            const gradeVal = Number(params[1] ?? 11);
            const scoreVal = Number(params[2] ?? 9.0);
            dbRows.push({
              id: dbRows.length + 1,
              name,
              grade: gradeVal,
              score: scoreVal,
            });
            target.conn.committed = false;
            target.lastRows = [];
            return target;
          }
          if (sqlUpper.startsWith('UPDATE')) {
            const newScore = Number(params[0] ?? 9.5);
            const targetName = String(params[1] ?? '');
            dbRows.forEach((r) => {
              if (!targetName || r.name === targetName) r.score = newScore;
            });
            target.conn.committed = false;
            return target;
          }
          target.lastRows = [];
          return target;
        }
        if (method === 'fetchall') {
          return [...target.lastRows];
        }
        if (method === 'fetchone') {
          return target.lastRows[0] ?? null;
        }
      }

      // Dict methods
      if (isPyDict(target)) {
        if (method === 'get') {
          const key = formatPyValue(args[0] ?? '');
          return key in target.data ? target.data[key] : (args[1] ?? null);
        }
        if (method === 'keys') {
          return Object.keys(target.data);
        }
        if (method === 'values') {
          return Object.values(target.data);
        }
      }

      // String methods
      if (typeof target === 'string') {
        if (method === 'upper') return target.toUpperCase();
        if (method === 'lower') return target.toLowerCase();
        if (method === 'title') return target.replace(/\b\w/g, (c) => c.toUpperCase());
        if (method === 'strip') return target.trim();
        if (method === 'split') {
          const sep = args.length > 0 ? String(args[0]) : ' ';
          return target.split(sep).map((s) => s.trim());
        }
        if (method === 'join' && Array.isArray(args[0])) {
          return args[0].map((item) => formatPyValue(item)).join(target);
        }
        if (method === 'replace' && args.length >= 2) {
          return target.split(String(args[0])).join(String(args[1]));
        }
      }

      // List methods
      if (Array.isArray(target)) {
        if (method === 'append' && args.length >= 1) {
          target.push(args[0]);
          return null;
        }
        if (method === 'pop') {
          return target.pop() ?? null;
        }
      }

      throw new Error(`Unknown method .${method}()`);
    }

    // Function call e.g. len(x), range(1, 5), custom def
    const callMatch = expr.match(/^([A-Za-z_]\w*)\((.*)\)$/);
    if (callMatch) {
      const fnName = callMatch[1];
      const rawArgs = callMatch[2].trim() ? splitTopLevelArgs(callMatch[2]) : [];
      const args = rawArgs.map((a) => evalExpr(a, scope));

      if (fnName === 'print') {
        outputLines.push(args.map((a) => formatPyValue(a)).join(' '));
        return null;
      }
      if (fnName === 'len') {
        const v = args[0];
        if (Array.isArray(v) || typeof v === 'string') return v.length;
        if (isPyDict(v)) return Object.keys(v.data).length;
        throw new Error('len() expects a list, dict, or string.');
      }
      if (fnName === 'str') return formatPyValue(args[0] ?? '');
      if (fnName === 'int') return Math.trunc(Number(args[0] ?? 0));
      if (fnName === 'float') return Number(args[0] ?? 0);
      if (fnName === 'bool') return Boolean(args[0]);
      if (fnName === 'abs') return Math.abs(Number(args[0] ?? 0));
      if (fnName === 'min') {
        const arr = Array.isArray(args[0]) ? args[0] : args;
        return Math.min(...arr.map(Number));
      }
      if (fnName === 'max') {
        const arr = Array.isArray(args[0]) ? args[0] : args;
        return Math.max(...arr.map(Number));
      }
      if (fnName === 'sum') {
        const arr = Array.isArray(args[0]) ? args[0] : args;
        return arr.reduce<number>((acc, x) => acc + Number(x), 0);
      }
      if (fnName === 'round') {
        const val = Number(args[0] ?? 0);
        const digits = Number(args[1] ?? 0);
        const factor = Math.pow(10, digits);
        return Math.round(val * factor) / factor;
      }
      if (fnName === 'range') {
        let start = 0;
        let stop = 0;
        let step = 1;
        if (args.length === 1) stop = Number(args[0]);
        else if (args.length >= 2) {
          start = Number(args[0]);
          stop = Number(args[1]);
          if (args.length >= 3) step = Number(args[2]) || 1;
        }
        const seq: number[] = [];
        if (step > 0) {
          for (let n = start; n < stop && seq.length < 250; n += step) seq.push(n);
        } else if (step < 0) {
          for (let n = start; n > stop && seq.length < 250; n += step) seq.push(n);
        }
        return seq;
      }

      const userFn = functions[fnName];
      if (userFn) {
        const localScope: Record<string, PyValue> = { ...globalScope };
        userFn.params.forEach((p, idx) => {
          localScope[p] = args[idx] ?? null;
        });
        try {
          execBlock(userFn.body, localScope);
          return null;
        } catch (sig) {
          if (sig instanceof ReturnSignal) {
            return sig.value;
          }
          throw sig;
        }
      }

      throw new Error(`Function "${fnName}" is not defined.`);
    }

    // Variable lookup
    if (/^[A-Za-z_]\w*$/.test(expr)) {
      if (expr in scope) return scope[expr];
      if (expr in globalScope) return globalScope[expr];
      throw new Error(`Name "${expr}" is not defined yet.`);
    }

    throw new Error(`Cannot understand expression: ${expr}`);
  };

  function isBalancedMethodTarget(targetExpr: string): boolean {
    let quote: '"' | "'" | null = null;
    let p = 0;
    let b = 0;
    for (let i = 0; i < targetExpr.length; i++) {
      const ch = targetExpr[i];
      if (quote) {
        if (ch === '\\') {
          i++;
          continue;
        }
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === '"' || ch === "'") quote = ch;
      else if (ch === '(') p++;
      else if (ch === ')') p--;
      else if (ch === '[') b++;
      else if (ch === ']') b--;
    }
    return p === 0 && b === 0;
  }

  const collectBlock = (
    sourceLines: CodeLine[],
    startIdx: number,
    parentIndent: number
  ): { block: CodeLine[]; nextIdx: number } => {
    const block: CodeLine[] = [];
    let j = startIdx;
    while (j < sourceLines.length && sourceLines[j].indent > parentIndent) {
      block.push(sourceLines[j]);
      j++;
    }
    return { block, nextIdx: j };
  };

  const execBlock = (blockLines: CodeLine[], scope: Record<string, PyValue>): void => {
    let i = 0;
    while (i < blockLines.length) {
      steps++;
      if (steps > MAX_STEPS) {
        throw new Error('Loop stopped safely (maximum 800 steps reached).');
      }

      const line = blockLines[i];
      const text = line.raw;

      // import sqlite3 / json / csv
      const importMatch = text.match(/^import\s+([A-Za-z_]\w*)$/);
      if (importMatch) {
        const modName = importMatch[1];
        if (modName === 'sqlite3' || modName === 'json' || modName === 'csv') {
          scope[modName] = { __pyModule: modName };
        }
        i++;
        continue;
      }

      // try / except block
      if (text === 'try:') {
        const tryCollect = collectBlock(blockLines, i + 1, line.indent);
        let cursor = tryCollect.nextIdx;
        let exceptBody: CodeLine[] = [];
        let exceptVar: string | null = null;

        if (cursor < blockLines.length && blockLines[cursor].indent === line.indent) {
          const excLine = blockLines[cursor].raw;
          const excMatch = excLine.match(/^except(?:\s+Exception(?:\s+as\s+([A-Za-z_]\w*))?)?\s*:$/);
          if (excMatch) {
            exceptVar = excMatch[1] || null;
            const excCollect = collectBlock(blockLines, cursor + 1, line.indent);
            exceptBody = excCollect.block;
            cursor = excCollect.nextIdx;
          }
        }

        try {
          execBlock(tryCollect.block, scope);
        } catch (err: any) {
          if (err instanceof ReturnSignal) throw err;
          if (exceptBody.length > 0) {
            if (exceptVar) scope[exceptVar] = err?.message || 'Error';
            execBlock(exceptBody, scope);
          } else {
            throw err;
          }
        }
        i = cursor;
        continue;
      }

      // def function(params):
      const defMatch = text.match(/^def\s+([A-Za-z_]\w*)\(([^)]*)\)\s*:$/);
      if (defMatch) {
        const fnName = defMatch[1];
        const params = defMatch[2]
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean);
        const { block, nextIdx } = collectBlock(blockLines, i + 1, line.indent);
        if (block.length === 0) {
          throw new Error(`Line ${line.lineNumber}: Function "${fnName}" needs an indented body.`);
        }
        functions[fnName] = { params, body: block };
        i = nextIdx;
        continue;
      }

      // return statement
      if (text === 'return' || text.startsWith('return ')) {
        const expr = text === 'return' ? 'None' : text.slice(7).trim();
        throw new ReturnSignal(evalExpr(expr, scope));
      }

      // if / elif / else chain
      const ifMatch = text.match(/^if\s+(.+)\s*:$/);
      if (ifMatch) {
        const branches: Array<{ cond: string | null; body: CodeLine[] }> = [];
        const first = collectBlock(blockLines, i + 1, line.indent);
        branches.push({ cond: ifMatch[1], body: first.block });
        let cursor = first.nextIdx;

        while (cursor < blockLines.length && blockLines[cursor].indent === line.indent) {
          const branchLine = blockLines[cursor];
          const elifMatch = branchLine.raw.match(/^elif\s+(.+)\s*:$/);
          const elseMatch = branchLine.raw.match(/^else\s*:$/);
          if (elifMatch) {
            const b = collectBlock(blockLines, cursor + 1, line.indent);
            branches.push({ cond: elifMatch[1], body: b.block });
            cursor = b.nextIdx;
          } else if (elseMatch) {
            const b = collectBlock(blockLines, cursor + 1, line.indent);
            branches.push({ cond: null, body: b.block });
            cursor = b.nextIdx;
            break;
          } else {
            break;
          }
        }

        for (const branch of branches) {
          if (branch.cond === null || Boolean(evalExpr(branch.cond, scope))) {
            execBlock(branch.body, scope);
            break;
          }
        }
        i = cursor;
        continue;
      }

      // for var in iterable:
      const forMatch = text.match(/^for\s+([A-Za-z_]\w*)\s+in\s+(.+)\s*:$/);
      if (forMatch) {
        const loopVar = forMatch[1];
        const iterable = evalExpr(forMatch[2], scope);
        const { block, nextIdx } = collectBlock(blockLines, i + 1, line.indent);
        if (Array.isArray(iterable)) {
          for (const item of iterable) {
            scope[loopVar] = item;
            execBlock(block, scope);
          }
        } else if (typeof iterable === 'string') {
          for (const ch of iterable) {
            scope[loopVar] = ch;
            execBlock(block, scope);
          }
        } else {
          throw new Error(`Line ${line.lineNumber}: Cannot loop over ${formatPyValue(iterable)}.`);
        }
        i = nextIdx;
        continue;
      }

      // while condition:
      const whileMatch = text.match(/^while\s+(.+)\s*:$/);
      if (whileMatch) {
        const { block, nextIdx } = collectBlock(blockLines, i + 1, line.indent);
        while (Boolean(evalExpr(whileMatch[1], scope))) {
          steps++;
          if (steps > MAX_STEPS) {
            throw new Error('While loop stopped safely (infinite loop protection).');
          }
          execBlock(block, scope);
        }
        i = nextIdx;
        continue;
      }

      // Augmented assignment (+=, -=, *=, /=)
      const augMatch = text.match(/^([A-Za-z_]\w*)\s*(\+=|-=|\*=|\/=)\s*(.+)$/);
      if (augMatch) {
        const [, varName, op, rhsExpr] = augMatch;
        const curVal = varName in scope ? scope[varName] : globalScope[varName];
        if (curVal === undefined) {
          throw new Error(`Line ${line.lineNumber}: "${varName}" is not defined before "${op}".`);
        }
        const rhsVal = evalExpr(rhsExpr, scope);
        if (op === '+=') {
          scope[varName] =
            typeof curVal === 'string' || typeof rhsVal === 'string'
              ? `${formatPyValue(curVal)}${formatPyValue(rhsVal)}`
              : Number(curVal) + Number(rhsVal);
        } else if (op === '-=') {
          scope[varName] = Number(curVal) - Number(rhsVal);
        } else if (op === '*=') {
          scope[varName] = Number(curVal) * Number(rhsVal);
        } else if (op === '/=') {
          scope[varName] = Number(curVal) / Number(rhsVal);
        }
        i++;
        continue;
      }

      // Standard variable assignment (avoid confusing == with =)
      const assignMatch = text.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
      if (assignMatch && !text.startsWith('=') && !/^[A-Za-z_]\w*\s*==/.test(text)) {
        const [, varName, rhsExpr] = assignMatch;
        scope[varName] = evalExpr(rhsExpr, scope);
        i++;
        continue;
      }

      // Expression statement (e.g., print(...), conn.close())
      evalExpr(text, scope);
      i++;
    }
  };

  try {
    execBlock(lines, globalScope);
    return {
      success: true,
      outputLines,
    };
  } catch (err: any) {
    if (err instanceof ReturnSignal) {
      return { success: true, outputLines };
    }
    return {
      success: false,
      outputLines,
      errorMessage: err?.message || 'Syntax or runtime error in Python code.',
    };
  }
}
