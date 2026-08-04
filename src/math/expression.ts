export const MATH_LIMITS = {
  maxExpressions: 8,
  maxExpressionLength: 256,
  maxAstNodes: 128,
  maxSamples: 30_000,
  maxSubdivisionDepth: 9,
  maxImplicitGrid: 160,
  timeoutMs: 750,
  maxOutputDimension: 1600,
} as const;

export class MathInputError extends Error {
  constructor(
    public readonly path: string,
    message: string,
  ) {
    super(message);
    this.name = "MathInputError";
  }
}

type Token = {
  type: "number" | "identifier" | "symbol" | "eof";
  value: string;
};
type AstNode =
  | { kind: "number"; value: number }
  | { kind: "variable"; name: string }
  | { kind: "unary"; operator: "+" | "-"; value: AstNode }
  | {
      kind: "binary";
      operator: "+" | "-" | "*" | "/" | "^";
      left: AstNode;
      right: AstNode;
    }
  | { kind: "call"; name: string; args: AstNode[] };

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  sqrt: Math.sqrt,
  abs: Math.abs,
  exp: Math.exp,
  log: Math.log,
  ln: Math.log,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  min: Math.min,
  max: Math.max,
};

const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E };

function tokenize(source: string, path: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  while (index < source.length) {
    const char = source[index];
    if (/\s/.test(char)) {
      index++;
      continue;
    }
    const numberMatch = source
      .slice(index)
      .match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i);
    if (numberMatch) {
      tokens.push({ type: "number", value: numberMatch[0] });
      index += numberMatch[0].length;
      continue;
    }
    const identifierMatch = source
      .slice(index)
      .match(/^[A-Za-z_][A-Za-z0-9_]*/);
    if (identifierMatch) {
      tokens.push({
        type: "identifier",
        value: identifierMatch[0].toLowerCase(),
      });
      index += identifierMatch[0].length;
      continue;
    }
    if ("+-*/^(),".includes(char)) {
      tokens.push({ type: "symbol", value: char });
      index++;
      continue;
    }
    throw new MathInputError(path, `contains unsupported character '${char}'`);
  }
  tokens.push({ type: "eof", value: "" });
  return tokens;
}

class Parser {
  private index = 0;
  private nodes = 0;

  constructor(
    private readonly tokens: Token[],
    private readonly variables: Set<string>,
    private readonly path: string,
  ) {}

  parse(): AstNode {
    const node = this.parseAdditive();
    if (this.current().type !== "eof")
      throw new MathInputError(
        this.path,
        `unexpected token '${this.current().value}'`,
      );
    return node;
  }

  private make<T extends AstNode>(node: T): T {
    this.nodes++;
    if (this.nodes > MATH_LIMITS.maxAstNodes)
      throw new MathInputError(
        this.path,
        `exceeds ${MATH_LIMITS.maxAstNodes} AST nodes`,
      );
    return node;
  }

  private current() {
    return this.tokens[this.index];
  }

  private take(value?: string) {
    const token = this.current();
    if (value !== undefined && token.value !== value)
      throw new MathInputError(this.path, `expected '${value}'`);
    this.index++;
    return token;
  }

  private parseAdditive(): AstNode {
    let node = this.parseMultiplicative();
    while (this.current().value === "+" || this.current().value === "-") {
      const operator = this.take().value as "+" | "-";
      node = this.make({
        kind: "binary",
        operator,
        left: node,
        right: this.parseMultiplicative(),
      });
    }
    return node;
  }

  private parseMultiplicative(): AstNode {
    let node = this.parseUnary();
    while (this.current().value === "*" || this.current().value === "/") {
      const operator = this.take().value as "*" | "/";
      node = this.make({
        kind: "binary",
        operator,
        left: node,
        right: this.parseUnary(),
      });
    }
    return node;
  }

  private parseUnary(): AstNode {
    if (this.current().value === "+" || this.current().value === "-") {
      const operator = this.take().value as "+" | "-";
      return this.make({ kind: "unary", operator, value: this.parseUnary() });
    }
    return this.parsePower();
  }

  private parsePower(): AstNode {
    const left = this.parsePrimary();
    if (this.current().value === "^") {
      this.take("^");
      return this.make({
        kind: "binary",
        operator: "^",
        left,
        right: this.parseUnary(),
      });
    }
    return left;
  }

  private parsePrimary(): AstNode {
    const token = this.current();
    if (token.type === "number") {
      this.take();
      return this.make({ kind: "number", value: Number(token.value) });
    }
    if (token.type === "identifier") {
      const name = this.take().value;
      if (this.current().value === "(") {
        if (!FUNCTIONS[name])
          throw new MathInputError(
            this.path,
            `function '${name}' is not allowed`,
          );
        this.take("(");
        const args: AstNode[] = [];
        if (this.current().value !== ")") {
          args.push(this.parseAdditive());
          while (this.current().value === ",") {
            this.take(",");
            args.push(this.parseAdditive());
          }
        }
        this.take(")");
        if (
          name === "min" || name === "max" ? args.length < 1 : args.length !== 1
        )
          throw new MathInputError(
            this.path,
            `'${name}' has an invalid number of arguments`,
          );
        return this.make({ kind: "call", name, args });
      }
      if (name in CONSTANTS)
        return this.make({ kind: "number", value: CONSTANTS[name] });
      if (!this.variables.has(name))
        throw new MathInputError(
          this.path,
          `variable '${name}' is not allowed`,
        );
      return this.make({ kind: "variable", name });
    }
    if (token.value === "(") {
      this.take("(");
      const node = this.parseAdditive();
      this.take(")");
      return node;
    }
    throw new MathInputError(
      this.path,
      `unexpected token '${token.value || "end of expression"}'`,
    );
  }
}

function evaluate(
  node: AstNode,
  variables: Record<string, number>,
  deadline: number,
): number {
  if (Date.now() > deadline)
    throw new MathInputError("expressions", "calculation timed out");
  switch (node.kind) {
    case "number":
      return node.value;
    case "variable":
      return variables[node.name];
    case "unary": {
      const value = evaluate(node.value, variables, deadline);
      return node.operator === "-" ? -value : value;
    }
    case "binary": {
      const left = evaluate(node.left, variables, deadline);
      const right = evaluate(node.right, variables, deadline);
      switch (node.operator) {
        case "+":
          return left + right;
        case "-":
          return left - right;
        case "*":
          return left * right;
        case "/":
          return left / right;
        case "^":
          return left ** right;
      }
      throw new MathInputError(
        "expressions",
        "contains an unsupported operator",
      );
    }
    case "call":
      return FUNCTIONS[node.name](
        ...node.args.map((arg) => evaluate(arg, variables, deadline)),
      );
  }
}

export type CompiledExpression = (
  variables: Record<string, number>,
  deadline: number,
) => number;

export function compileExpression(
  source: string,
  variables: readonly string[],
  path: string,
): CompiledExpression {
  if (typeof source !== "string" || source.trim().length === 0)
    throw new MathInputError(path, "must be a non-empty string");
  if (source.length > MATH_LIMITS.maxExpressionLength)
    throw new MathInputError(
      path,
      `must not exceed ${MATH_LIMITS.maxExpressionLength} characters`,
    );
  const ast = new Parser(
    tokenize(source, path),
    new Set(variables),
    path,
  ).parse();
  return (values, deadline) => evaluate(ast, values, deadline);
}

export function finiteBound(
  value: unknown,
  path: string,
  deadline: number,
): number {
  if (typeof value === "number") {
    if (Number.isFinite(value)) return value;
    throw new MathInputError(path, "must be finite");
  }
  if (typeof value !== "string")
    throw new MathInputError(path, "must be a number or constant expression");
  const result = compileExpression(value, [], path)({}, deadline);
  if (!Number.isFinite(result))
    throw new MathInputError(path, "must evaluate to a finite number");
  return result;
}
