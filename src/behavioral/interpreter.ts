/**
 * Interpreter: represent sentences of a small language as a tree of expressions
 * and evaluate that tree against a context (variables, a record, the environment).
 *
 * The three stages are separate building blocks:
 * - {@link createLexer}: text to tokens (lexing).
 * - {@link TokenStream}: a cursor over tokens for hand-written recursive-descent
 *   parsers (parsing).
 * - {@link createInterpreter}: evaluates a syntax tree (a discriminated union),
 *   with compile-time exhaustiveness over node types.
 *
 * {@link Expression} is the classic object-oriented form, where every node class
 * implements `interpret(context)` itself.
 */
import type { Discriminated } from './visitor.js';

/** Error raised while lexing or parsing, with the character offset where it happened. */
export class ParseError extends Error {
  constructor(
    message: string,
    readonly position: number,
  ) {
    super(message);
    this.name = 'ParseError';
  }
}

export interface Token<T extends string = string> {
  readonly type: T;
  readonly text: string;
  /** Character offset of the token in the input. */
  readonly position: number;
}

export interface LexerRule<T extends string> {
  readonly type: T;
  readonly pattern: RegExp;
  /** Matched text is dropped (whitespace, comments). */
  readonly skip?: boolean;
}

export type Lexer<T extends string> = (input: string) => Token<T>[];

/**
 * Builds a tokenizer from an ordered list of rules. At each position the first
 * rule that matches wins, so list keywords before identifiers. Input that no
 * rule matches throws a {@link ParseError}.
 */
export function createLexer<const T extends string>(rules: readonly LexerRule<T>[]): Lexer<T> {
  const compiled = rules.map((rule) => ({
    ...rule,
    sticky: new RegExp(rule.pattern.source, rule.pattern.flags.replace(/[gy]/g, '') + 'y'),
  }));

  return (input) => {
    const tokens: Token<T>[] = [];
    let position = 0;
    scan: while (position < input.length) {
      for (const rule of compiled) {
        rule.sticky.lastIndex = position;
        const match = rule.sticky.exec(input);
        if (!match || match[0].length === 0) continue;
        if (!rule.skip) tokens.push({ type: rule.type, text: match[0], position });
        position += match[0].length;
        continue scan;
      }
      throw new ParseError(`Unexpected character "${input[position]}" at position ${position}`, position);
    }
    return tokens;
  };
}

/** A cursor over tokens with the usual helpers for recursive-descent parsing. */
export class TokenStream<T extends string = string> {
  readonly #tokens: readonly Token<T>[];
  #index = 0;

  constructor(tokens: readonly Token<T>[]) {
    this.#tokens = tokens;
  }

  /** True when every token has been consumed. */
  get done(): boolean {
    return this.#index >= this.#tokens.length;
  }

  /** Looks ahead without consuming. */
  peek(offset = 0): Token<T> | undefined {
    return this.#tokens[this.#index + offset];
  }

  /** Consumes and returns the next token. Throws at the end of input. */
  next(): Token<T> {
    const token = this.#tokens[this.#index];
    if (!token) throw new ParseError('Unexpected end of input', this.#endPosition());
    this.#index++;
    return token;
  }

  /** Consumes the next token only if it has the given type (and text, when given). */
  match(type: T, text?: string): Token<T> | undefined {
    const token = this.peek();
    if (!token || token.type !== type || (text !== undefined && token.text !== text)) return undefined;
    this.#index++;
    return token;
  }

  /** Like `match`, but a mismatch is a {@link ParseError}. */
  expect(type: T, text?: string): Token<T> {
    const token = this.match(type, text);
    if (token) return token;
    const expected = text === undefined ? type : `"${text}"`;
    const found = this.peek();
    throw found
      ? new ParseError(`Expected ${expected} but found "${found.text}" at position ${found.position}`, found.position)
      : new ParseError(`Expected ${expected} but reached the end of input`, this.#endPosition());
  }

  /** Throws unless every token has been consumed. */
  expectEnd(): void {
    const token = this.peek();
    if (token) throw new ParseError(`Unexpected "${token.text}" at position ${token.position}`, token.position);
  }

  #endPosition(): number {
    const last = this.#tokens[this.#tokens.length - 1];
    return last ? last.position + last.text.length : 0;
  }
}

/**
 * Evaluates a child node. Pass a different context to create a new scope
 * (local variables, a loop item, …).
 */
export type Evaluate<N, C, R> = (node: N, context?: C) => R;

/** One evaluation rule per node type of `N`, keyed by its `type`. */
export type InterpreterRules<N extends Discriminated, C, R> = {
  readonly [K in N['type']]: (node: Extract<N, { type: K }>, context: C, evaluate: Evaluate<N, C, R>) => R;
};

export type Interpreter<N extends Discriminated, C, R> = (node: N, context: C) => R;

/**
 * Builds an evaluator for a syntax tree. Each rule receives its node, the current
 * context and `evaluate` for its children. Missing rules are a type error.
 */
export function createInterpreter<N extends Discriminated, C, R>(
  rules: InterpreterRules<N, C, R>,
): Interpreter<N, C, R> {
  const run = (node: N, context: C): R => {
    const rule = rules[node.type as N['type']] as
      | ((node: N, context: C, evaluate: Evaluate<N, C, R>) => R)
      | undefined;
    if (!rule) throw new Error(`No interpreter rule for node type "${node.type}"`);
    return rule(node, context, (child, childContext = context) => run(child, childContext));
  };
  return run;
}

/** Classic form: every node of the expression tree knows how to interpret itself. */
export interface Expression<C, R> {
  interpret(context: C): R;
}
