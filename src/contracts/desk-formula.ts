/** The desk and its server-side checker use the same small arithmetic language. */
export const CONSTANTS: Readonly<Record<string, number>> = {
  pi: Math.PI, e: Math.E, c: 299792458, h: 6.62607015e-34, hbar: 1.054571817e-34,
  kB: 1.380649e-23, qe: 1.602176634e-19, me: 9.1093837015e-31, a0: 5.29177210903e-11,
  eps0: 8.8541878128e-12, NA: 6.02214076e23,
};

const single: Record<string, (value: number) => number> = {
  sqrt: Math.sqrt, cbrt: Math.cbrt, exp: Math.exp, ln: Math.log, log: Math.log10, log2: Math.log2,
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, abs: Math.abs, floor: Math.floor,
  round: Math.round, ceil: Math.ceil,
};

type Scope = Readonly<Record<string, number>>;
type Formula = (values: Scope) => number;

function finite(value: number) {
  if (!Number.isFinite(value)) throw new Error("This calculation is undefined or out of range.");
  return value;
}

function named(name: string, values: Scope) {
  if (Object.hasOwn(values, name)) return finite(values[name]);
  if (Object.hasOwn(CONSTANTS, name)) return CONSTANTS[name];
  throw new Error("Unknown symbol “" + name + "”. Check capitals and use * between variable names.");
}

function calculate(op: string, left: Formula, right: Formula): Formula {
  switch (op) {
    case "+": return env => finite(left(env) + right(env));
    case "-": return env => finite(left(env) - right(env));
    case "*": return env => finite(left(env) * right(env));
    case "/": return env => finite(left(env) / right(env));
    case "^": return env => finite(left(env) ** right(env));
    default: throw new Error("Use an arithmetic operator.");
  }
}

function call(name: string, args: Formula[]): Formula {
  if (name === "min" || name === "max") {
    if (args.length < 2) throw new Error(name + " needs at least two values.");
    const op = name === "min" ? Math.min : Math.max;
    return env => op(...args.map(arg => arg(env)));
  }
  if (args.length !== 1) throw new Error(name + " takes one value.");
  return env => {
    const x = args[0](env);
    if (name === "tan" && Math.abs(Math.cos(x)) < 1e-12) throw new Error("Tangent is undefined here.");
    const y = finite(single[name](x));
    return ["sin", "cos", "tan"].includes(name) && Math.abs(y) < 1e-15 ? 0 : y;
  };
}

const symbol = /^[a-z_]/i;
const literal = /^[\d.]/;

/** Compile into arithmetic closures. There is no host-language evaluation or property access. */
export function formula(source: string): Formula {
  if (!source.trim()) throw new Error("Enter a formula first.");
  if (source.length > 400) throw new Error("Use at most 400 characters.");
  const compact = source.replace(/π/g, " pi ").replace(/[ħℏ]/g, " hbar ")
    .replace(/[×·]/g, "*").replace(/÷/g, "/").replace(/−/g, "-")
    .replace(/²/g, "^2").replace(/³/g, "^3").replace(/\*\*/g, "^");
  const parts = compact.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[a-zA-Z_]\w*|\S/g) ?? [];
  if (parts.length > 200) throw new Error("Try a shorter formula.");
  let i = 0;
  const peek = () => parts[i] ?? "";
  const take = (token: string) => {
    if (peek() !== token) return false;
    i++;
    return true;
  };
  function close() {
    if (!take(")")) throw new Error("A closing parenthesis is missing.");
  }
  function atom(depth: number): Formula {
    const token = peek();
    if (take("(")) {
      const inner = read(0, depth + 1);
      close();
      return inner;
    }
    if (!token) throw new Error("The formula needs another value.");
    i++;
    if (literal.test(token)) {
      const n = finite(Number(token));
      if (!n && /[1-9]/.test(token.split(/[eE]/)[0])) throw new Error("That number is too small to represent.");
      return () => n;
    }
    if (!symbol.test(token)) throw new Error("Check the symbol “" + token + "”. Enter just the right side of the equation.");
    if (!Object.hasOwn(single, token) && token !== "min" && token !== "max") return env => named(token, env);
    if (!take("(")) throw new Error("Put the value after " + token + " in parentheses.");
    const args = [read(0, depth + 1)];
    while (take(",")) args.push(read(0, depth + 1));
    close();
    return call(token, args);
  }

  // Powers associate to the right and bind more tightly than a leading sign.
  function read(minimum: number, depth: number): Formula {
    if (depth > 40) throw new Error("Try fewer nested brackets or powers.");
    let value: Formula;
    if (take("-")) {
      const inner = read(3, depth + 1);
      value = env => -inner(env);
    } else if (take("+")) value = read(3, depth + 1);
    else value = atom(depth);
    while (peek()) {
      const token = peek();
      const adjacent = token === "(" || symbol.test(token);
      const op = adjacent ? "*" : token;
      const rank = op === "^" ? 3 : op === "*" || op === "/" ? 2 : op === "+" || op === "-" ? 1 : -1;
      if (rank < minimum) break;
      if (!adjacent) i++;
      const right = read(op === "^" ? rank : rank + 1, depth + 1);
      value = calculate(op, value, right);
    }
    return value;
  }

  const result = read(0, 0);
  if (peek()) throw new Error("Check “" + peek() + "” and the operator before it.");
  return result;
}
