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
import { InvalidInputError } from '@aws-amplify/codegen-ui';
import { factory, NumericLiteral, PrefixUnaryExpression, SyntaxKind } from 'typescript';

/**
 * Builds a numeric literal from a schema-supplied value. The value is parsed and
 * re-serialized, so the emitted text only ever contains the digits of a finite number.
 * Negative numbers are emitted as a unary minus applied to a non-negative literal.
 */
export const buildNumericLiteral = (
  value: string | number,
  context: string,
): NumericLiteral | PrefixUnaryExpression => {
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new InvalidInputError(`${context} is not a valid number: ${String(value)}`);
  }
  const parsed = typeof value === 'string' && value.trim() === '' ? NaN : Number(value);
  if (!Number.isFinite(parsed)) {
    throw new InvalidInputError(`${context} is not a valid number: ${JSON.stringify(value)}`);
  }
  const literal = factory.createNumericLiteral(String(Math.abs(parsed)));
  return parsed < 0 || Object.is(parsed, -0)
    ? factory.createPrefixUnaryExpression(SyntaxKind.MinusToken, literal)
    : literal;
};
