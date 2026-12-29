/*
  Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.

  Licensed under the Apache License, Version 2.0 (the "License").
  You may not use this file except in compliance with the License.
  You may obtain a copy of the License at

      http://www.apache.org/licenses/LICENSE-2.0

  Unless required by applicable law or agreed to in writing, software
  distributed under the License is distributed on an "AS IS" BASIS,
  WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
  See the License for the specific language governing permissions and
  limitations under the License.
 */
import { InvalidInputError, StudioComponent, StudioTemplateRendererFactory } from '@aws-amplify/codegen-ui';
import { createPrinter, createSourceFile, EmitHint, Node, ScriptKind, ScriptTarget } from 'typescript';
import { AmplifyRenderer } from '../amplify-ui-renderers/amplify-renderer';
import { createValidationExpression } from '../forms/form-renderer-helper/validation';
import { buildNumericLiteral } from '../utils/numeric-literal';

const print = (node: Node): string =>
  createPrinter().printNode(
    EmitHint.Unspecified,
    node,
    createSourceFile('test.tsx', '', ScriptTarget.ES2015, true, ScriptKind.TSX),
  );

const renderWithNumberDefault = (defaultValue: string): string =>
  new StudioTemplateRendererFactory((component: StudioComponent) => new AmplifyRenderer(component, {}))
    .buildRenderer({
      id: '1234',
      name: 'NumberDefault',
      componentType: 'Text',
      properties: { label: { bindingProperties: { property: 'count' } } },
      bindingProperties: { count: { type: 'Number', defaultValue } },
    } as unknown as StudioComponent)
    .renderComponent().componentText;

describe('buildNumericLiteral', () => {
  it.each([
    ['7', '7'],
    ['0', '0'],
    ['1.5', '1.5'],
    ['1e3', '1000'],
    ['-3', '-3'],
    [' 12 ', '12'],
    [42, '42'],
    ['-0', '-0'],
  ])('emits %p as %p', (input, expected) => {
    expect(print(buildNumericLiteral(input, 'value'))).toBe(expected);
  });

  it.each(["(globalThis.MARK = 'x', 7)", '7; foo()', '1 + 1', '', '   ', 'abc', 'NaN', 'Infinity', '-Infinity', '1,2'])(
    'rejects %p',
    (input) => {
      expect(() => buildNumericLiteral(input, 'value')).toThrow(InvalidInputError);
    },
  );

  it('rejects non-string, non-number input', () => {
    expect(() => buildNumericLiteral({} as any, 'value')).toThrow(InvalidInputError);
    expect(() => buildNumericLiteral(null as any, 'value')).toThrow(InvalidInputError);
    expect(() => buildNumericLiteral(Symbol('x') as any, 'value')).toThrow(InvalidInputError);
  });
});

describe('numeric binding default values', () => {
  it('renders a numeric default value', () => {
    expect(renderWithNumberDefault('7')).toContain('count = 7');
  });

  it('renders a negative default value', () => {
    expect(renderWithNumberDefault('-7')).toContain('count = -7');
  });

  it('rejects a default value that is not a number', () => {
    expect(() => renderWithNumberDefault("(globalThis.MARK = 'x', 7)")).toThrow(InvalidInputError);
  });
});

describe('validation numValues', () => {
  it('renders numeric values', () => {
    const output = print(createValidationExpression([{ type: 'GreaterThanNum', numValues: [3, 5] } as any]));
    expect(output).toContain('numValues: [3, 5]');
  });

  it('renders negative, decimal and string-typed values', () => {
    const output = print(createValidationExpression([{ type: 'GreaterThanNum', numValues: [-3, 1.5, '2'] } as any]));
    expect(output).toContain('numValues: [-3, 1.5, 2]');
  });

  it('rejects values that are not numbers', () => {
    expect(() =>
      createValidationExpression([{ type: 'GreaterThanNum', numValues: ["1); globalThis.MARK = 'x'; ("] } as any]),
    ).toThrow(InvalidInputError);
  });
});
