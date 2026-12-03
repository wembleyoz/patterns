import { describe, expect, expectTypeOf, it } from 'vitest';
import {
  createInterpreter,
  createLexer,
  ParseError,
  TokenStream,
  type Expression,
} from '../../src/behavioral/interpreter.js';

const lex = createLexer([
  { type: 'space', pattern: /\s+/, skip: true },
  { type: 'number', pattern: /\d+(\.\d+)?/ },
  { type: 'name', pattern: /[a-z]+/i },
  { type: 'op', pattern: /[-+*/()]/ },
]);

type Node =
  | { type: 'num'; value: number }
  | { type: 'var'; name: string }
  | { type: 'binary'; op: '+' | '-' | '*' | '/'; left: Node; right: Node };

/** expr := term (('+' | '-') term)* ; term := factor (('*' | '/') factor)* ; factor := number | name | '(' expr ')' */
function parse(input: string): Node {
  const tokens = new TokenStream(lex(input));
  const binary = (next: () => Node, ops: string[]): Node => {
    let left = next();
    for (;;) {
      const op = tokens.peek();
      if (op?.type !== 'op' || !ops.includes(op.text)) return left;
      tokens.next();
      left = { type: 'binary', op: op.text as '+', left, right: next() };
    }
  };
  const factor = (): Node => {
    if (tokens.match('op', '(')) {
      const inner = expr();
      tokens.expect('op', ')');
      return inner;
    }
    const name = tokens.match('name');
    if (name) return { type: 'var', name: name.text };
    return { type: 'num', value: Number(tokens.expect('number').text) };
  };
  const term = () => binary(factor, ['*', '/']);
  const expr = (): Node => binary(term, ['+', '-']);
  const tree = expr();
  tokens.expectEnd();
  return tree;
}

const evaluate = createInterpreter<Node, Record<string, number>, number>({
  num: (node) => node.value,
  var: (node, vars) => {
    const value = vars[node.name];
    if (value === undefined) throw new Error(`Unknown variable ${node.name}`);
    return value;
  },
  binary: (node, _vars, run) => {
    const [a, b] = [run(node.left), run(node.right)];
    return node.op === '+' ? a + b : node.op === '-' ? a - b : node.op === '*' ? a * b : a / b;
  },
});

describe('Interpreter', () => {
  it('lexes input into typed tokens and skips whitespace', () => {
    const tokens = lex('price * 2');
    expect(tokens).toEqual([
      { type: 'name', text: 'price', position: 0 },
      { type: 'op', text: '*', position: 6 },
      { type: 'number', text: '2', position: 8 },
    ]);
    expectTypeOf(tokens[0]!.type).toEqualTypeOf<'space' | 'number' | 'name' | 'op'>();
  });

  it('parses and evaluates with operator precedence and variables', () => {
    expect(evaluate(parse('2 + 3 * 4'), {})).toBe(14);
    expect(evaluate(parse('(2 + 3) * 4'), {})).toBe(20);
    expect(evaluate(parse('net * (1 + vat)'), { net: 100, vat: 0.23 })).toBe(123);
  });

  it('reports lexing and parsing errors with positions', () => {
    expect(() => lex('2 # 3')).toThrow(new ParseError('Unexpected character "#" at position 2', 2));
    expect(() => parse('(1 + 2')).toThrow('Expected ")" but reached the end of input');
    expect(() => parse('1 + 2)')).toThrow('Unexpected ")" at position 5');
    expect(() => parse('1 + * 2')).toThrow(
      expect.objectContaining({ name: 'ParseError', message: 'Expected number but found "*" at position 4', position: 4 }),
    );
  });

  it('lets a rule evaluate children in a new scope', () => {
    type Scoped = { type: 'num'; value: number } | { type: 'ref'; name: string } | { type: 'let'; name: string; value: Scoped; body: Scoped };
    const run = createInterpreter<Scoped, ReadonlyMap<string, number>, number>({
      num: (node) => node.value,
      ref: (node, scope) => scope.get(node.name) ?? NaN,
      let: (node, scope, evaluate) => evaluate(node.body, new Map([...scope, [node.name, evaluate(node.value)]])),
    });
    const program: Scoped = {
      type: 'let',
      name: 'x',
      value: { type: 'num', value: 5 },
      body: { type: 'ref', name: 'x' },
    };
    expect(run(program, new Map())).toBe(5);
    expect(run({ type: 'ref', name: 'x' }, new Map())).toBeNaN();
  });

  it('requires a rule for every node type', () => {
    // @ts-expect-error: the 'binary' rule is missing
    createInterpreter<Node, object, number>({ num: (n) => n.value, var: () => 0 });
  });

  it('supports the classic object-oriented form', () => {
    class Literal implements Expression<object, boolean> {
      constructor(private readonly value: boolean) {}
      interpret() {
        return this.value;
      }
    }
    class And implements Expression<object, boolean> {
      constructor(private readonly parts: Expression<object, boolean>[]) {}
      interpret(context: object) {
        return this.parts.every((part) => part.interpret(context));
      }
    }
    expect(new And([new Literal(true), new Literal(false)]).interpret({})).toBe(false);
  });
});
