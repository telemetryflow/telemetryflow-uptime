/**
 * sqlBeautify — dependency-free SQL pretty-printer for the TfoQueryViewer.
 * Handles the common analytic/OLTP shapes produced by QAN fingerprints and
 * examples: major clauses on their own lines, JOIN blocks indented, AND/OR
 * wrapped inside WHERE/HAVING, CTEs (WITH) and nested subqueries one level
 * deep. Strings, quoted identifiers and -- comments are preserved verbatim.
 */

/** Tokens that always start a new line (top level). */
const MAJOR = new Set([
  'SELECT', 'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'HAVING',
  'LIMIT', 'OFFSET', 'UNION', 'UNION ALL', 'INTERSECT', 'EXCEPT',
  'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'RETURNING',
  'WITH',
]);

/** Clauses rendered indented one level under FROM. */
const JOIN = new Set([
  'JOIN', 'INNER JOIN', 'LEFT JOIN', 'LEFT OUTER JOIN', 'RIGHT JOIN',
  'RIGHT OUTER JOIN', 'FULL JOIN', 'FULL OUTER JOIN', 'CROSS JOIN',
  'LEFT JOIN LATERAL', 'CROSS JOIN LATERAL',
]);

const AND_OR = new Set(['AND', 'OR']);

const INDENT = '  ';

/** Split SQL into word tokens / strings / comments / punctuation, preserving strings & comments verbatim. */
function tokenize(sql: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  const n = sql.length;
  while (i < n) {
    const ch = sql[i];
    // line comment
    if (ch === '-' && sql[i + 1] === '-') {
      const end = sql.indexOf('\n', i);
      const stop = end === -1 ? n : end;
      tokens.push(sql.slice(i, stop));
      i = stop;
      continue;
    }
    // block comment
    if (ch === '/' && sql[i + 1] === '*') {
      const end = sql.indexOf('*/', i + 2);
      const stop = end === -1 ? n : end + 2;
      tokens.push(sql.slice(i, stop));
      i = stop;
      continue;
    }
    // strings ('…' / "…" / `…`) with '' doubling
    if (ch === "'" || ch === '"' || ch === '`') {
      let j = i + 1;
      while (j < n) {
        if (sql[j] === ch) {
          if (ch === "'" && sql[j + 1] === "'") { j += 2; continue; }
          break;
        }
        j++;
      }
      tokens.push(sql.slice(i, Math.min(j + 1, n)));
      i = j + 1;
      continue;
    }
    // word (letters/digits/_/$/#)
    if (/[A-Za-z0-9_$#]/.test(ch)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_$#."]/.test(sql[j])) j++;
      // keep dotted identifiers together (a.b.c) but stop before trailing dot
      let word = sql.slice(i, j);
      while (word.endsWith('.')) { j--; word = sql.slice(i, j); }
      tokens.push(word);
      i = j;
      continue;
    }
    // punctuation / whitespace
    if (/\s/.test(ch)) {
      let j = i;
      while (j < n && /\s/.test(sql[j])) j++;
      tokens.push(' ');
      i = j;
      continue;
    }
    tokens.push(ch);
    i++;
  }
  return tokens;
}

function normalize(tokens: string[]): string[] {
  // Merge multi-word clauses ("GROUP BY", "LEFT OUTER JOIN", …) and drop blanks.
  const out: string[] = [];
  const words = tokens.filter((t) => t !== ' ');
  for (let i = 0; i < words.length; i++) {
    const two = `${words[i]} ${words[i + 1] ?? ''}`.trim().toUpperCase();
    const three = `${two} ${words[i + 2] ?? ''}`.trim().toUpperCase();
    if (three === 'LEFT OUTER JOIN' || three === 'RIGHT OUTER JOIN' || three === 'FULL OUTER JOIN') {
      out.push(three); i += 2; continue;
    }
    if (two === 'GROUP BY' || two === 'ORDER BY' || two === 'UNION ALL' || two === 'INSERT INTO' || two === 'DELETE FROM') {
      out.push(two); i += 1; continue;
    }
    out.push(words[i]);
  }
  return out;
}

/**
 * Pretty-print a SQL statement.
 * Non-SQL / already short inputs pass through unchanged (safe default).
 */
export function sqlBeautify(sql: string): string {
  if (!sql) return sql;
  // Leave clearly non-SQL payloads and single short lines alone
  const trimmed = sql.trim();
  if (trimmed.length <= 40 && !/\n/.test(trimmed)) return trimmed;

  const tokens = normalize(tokenize(trimmed));
  const lines: string[] = [];
  let depth = 0;      // subquery nesting (parens)
  let joinDepth = 0;  // indent level under FROM for JOIN blocks
  let line = '';

  const flush = () => {
    const out = line.trim();
    if (out) lines.push(INDENT.repeat(depth + joinDepth) + out);
    line = '';
  };

  for (let k = 0; k < tokens.length; k++) {
    const t = tokens[k];
    const upper = t.toUpperCase();

    if (t === '(') {
      line += t;
      // Subquery? "(SELECT" → newline + indent
      const next = (tokens[k + 1] ?? '').toUpperCase();
      if (next === 'SELECT' || next === 'WITH') {
        flush();
        depth++;
      }
      continue;
    }
    if (t === ')') {
      if (depth > 0) {
        flush();
        depth--;
        lines.push(INDENT.repeat(depth + joinDepth) + ')');
      } else {
        line += t;
      }
      continue;
    }

    if (MAJOR.has(upper)) {
      flush();
      joinDepth = 0;
      line = upper === 'WITH' ? t : upper === t ? t : upper === 'UNION ALL' ? 'UNION ALL' : t;
      // keyword uppercase for readability
      line = t.replace(/^\w[\w ]*/, (m) => m.toUpperCase());
      continue;
    }
    if (JOIN.has(upper)) {
      flush();
      joinDepth = 1;
      line = t.replace(/^\w[\w ]*/, (m) => m.toUpperCase());
      continue;
    }
    if (AND_OR.has(upper) && depth === 0) {
      // wrap AND/OR inside top-level WHERE/HAVING; keep inline inside parens
      flush();
      line = upper + ' ';
      continue;
    }
    if (upper === 'ON' && joinDepth === 1) {
      flush();
      line = 'ON ';
      continue;
    }

    line += (line && !line.endsWith(' ') && !line.endsWith('(') && t !== ',' && t !== ')' && t !== '.' ? ' ' : '') + t;
    if (t === ',') line += ' ';
  }
  flush();
  return lines.join('\n');
}
