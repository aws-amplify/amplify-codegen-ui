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
import fs from 'fs';
import path from 'path';
import {
  getGenericFromDataStore,
  InvalidInputError,
  StudioForm,
  StudioTemplateRendererFactory,
  StudioView,
} from '@aws-amplify/codegen-ui';
import { createSourceFile, forEachChild, isIdentifier, Node, ScriptKind, ScriptTarget } from 'typescript';
import { AmplifyFormRenderer } from '../amplify-ui-renderers/amplify-form-renderer';
import { AmplifyViewRenderer } from '../amplify-ui-renderers/amplify-view-renderer';
import { assertSimpleIdentifier } from '../utils/identifiers';
import { defaultCLIRenderConfig } from './__utils__';

const SCHEMAS = path.join(__dirname, '..', '..', '..', 'codegen-ui', 'example-schemas');
const load = (p: string) => JSON.parse(fs.readFileSync(path.join(SCHEMAS, `${p}.json`), 'utf-8'));

const identifierNames = (code: string): string[] => {
  const names: string[] = [];
  const visit = (n: Node) => {
    if (isIdentifier(n)) names.push(n.text);
    forEachChild(n, visit);
  };
  visit(createSourceFile('out.jsx', code, ScriptTarget.ES2020, true, ScriptKind.JSX));
  return names;
};

const renameField = (form: any, from: string, to: string) => {
  const entries = Object.entries(form.fields).map(([k, v]) => [k === from ? to : k, v]);
  return { ...form, fields: Object.fromEntries(entries) };
};

const renderUpdateForm = (form: StudioForm, dataSchema = getGenericFromDataStore(load('datastore/product'))): string =>
  new StudioTemplateRendererFactory(
    (c: StudioForm) =>
      new AmplifyFormRenderer(c, dataSchema, defaultCLIRenderConfig, {
        isNonModelSupported: true,
        isRelationshipSupported: true,
      }),
  )
    .buildRenderer(form)
    .renderComponent().componentText;

const renderView = (view: StudioView): string =>
  new StudioTemplateRendererFactory(
    (c: StudioView) =>
      new AmplifyViewRenderer(c, getGenericFromDataStore(load('datastore/post-ds')), defaultCLIRenderConfig),
  )
    .buildRenderer(view)
    .renderComponent().componentText;

describe('assertSimpleIdentifier', () => {
  it.each(['Post', '_post', '$post', 'Post2'])('accepts %p', (name) => {
    expect(assertSimpleIdentifier(name, 'name')).toBe(name);
  });

  it.each(['', 'a.b', 'a b', 'x;y()', '1abc', 'a-b', 'class', 'default'])('rejects %p', (name) => {
    expect(() => assertSimpleIdentifier(name, 'name')).toThrow(InvalidInputError);
  });
});

describe('storage field record access', () => {
  const form = load('forms/product-datastore-update');

  it('uses property access for a field name that is an identifier', () => {
    expect(renderUpdateForm(form)).toContain('productRecord.imgKeys');
  });

  it('uses element access for a field name that is not an identifier', () => {
    const name = 'imgKeys;zzMarker()';
    const output = renderUpdateForm(renameField(form, 'imgKeys', name));
    expect(output).toContain(`productRecord["${name}"]`);
    expect(identifierNames(output)).not.toContain('zzMarker');
  });

  it('uses element access on the array branch when the field is an array in the data model', () => {
    const name = 'img keys';
    const dataSchema = getGenericFromDataStore(load('datastore/product'));
    const product: any = dataSchema.models.Product;
    product.fields[name] = product.fields.imgKeys;
    delete product.fields.imgKeys;
    const output = renderUpdateForm(renameField(form, 'imgKeys', name), dataSchema);
    expect(output).toContain(`productRecord["${name}"].map(`);
  });

  it('keeps a dot-path name as a nested read', () => {
    const output = renderUpdateForm(renameField(form, 'imgKeys', 'a.b'));
    expect(output).toContain('productRecord.a.b');
  });
});

describe('view dataSource.model', () => {
  const view = load('views/post-table-custom-format');

  it('renders a model name that is an identifier', () => {
    expect(renderView(view)).toContain('useDataStoreBinding');
  });

  it('rejects a model name that is not an identifier', () => {
    expect(() => renderView({ ...view, dataSource: { ...view.dataSource, model: 'Post;foo()' } })).toThrow(
      InvalidInputError,
    );
  });
});
