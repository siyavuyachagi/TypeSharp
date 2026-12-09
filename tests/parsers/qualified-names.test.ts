import { describe, it, expect, afterAll } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { parseCSharpFiles } from '../../src/parser';
import { generateTypeScriptFiles } from '../../src/generator';
import { makeTempProject, makeTempProjectWithFiles, cleanupTempProjects } from './_utils';
import { mergeWithDefaults } from '../../src/core';

async function parseFoo(body: string) {
  const { csproj } = makeTempProject(`
    namespace Test {
      [TypeSharp]
      public class Foo {
        ${body}
      }
    }
  `);
  const results = await parseCSharpFiles(mergeWithDefaults({ source: csproj, output: '/tmp/out' }));
  const foo = results.flatMap(r => r.classes).find(c => c.name === 'Foo')!;
  return { foo, prop: (n: string) => foo.properties.find((p: { name: string; }) => p.name === n) };
}

describe('fully qualified type names', () => {
  afterAll(cleanupTempProjects);

  describe('parsing', () => {
    it('does not drop a property with a qualified type (the original bug)', async () => {
      const { foo } = await parseFoo(`
        public List<IdentityUserRoleContext> Roles { get; set; } = [];
        public List<Domain.Common.IdentityUserRoleContext> QualifiedRoles { get; set; } = [];
      `);
      expect(foo.properties.map(p => p.name)).toEqual(['Roles', 'QualifiedRoles']);
    });

    it('qualified and unqualified declarations resolve to identical types', async () => {
      const { prop } = await parseFoo(`
        public List<Item> A { get; set; }
        public List<Domain.Common.Item> B { get; set; }
      `);
      const { name: _a, ...a } = prop('A')!;
      const { name: _b, ...b } = prop('B')!;
      expect(b).toEqual(a);
    });

    it('strips the namespace from a plain qualified type', async () => {
      const { prop } = await parseFoo(`public Domain.Common.Item One { get; set; }`);
      expect(prop('One')).toMatchObject({ type: 'Item', isArray: false, isNullable: false });
    });

    it('keeps nullability on qualified types', async () => {
      const { prop } = await parseFoo(`public Domain.Common.Item? One { get; set; }`);
      expect(prop('One')).toMatchObject({ type: 'Item', isNullable: true });
    });

    it('handles qualified collection wrappers', async () => {
      const { prop } = await parseFoo(`
        public System.Collections.Generic.List<System.Guid> Ids { get; set; }
        public System.Collections.Generic.IEnumerable<Domain.Item> Items { get; set; }
        public Domain.Item[] Arr { get; set; }
      `);
      expect(prop('Ids')).toMatchObject({ type: 'string', isArray: true });
      expect(prop('Items')).toMatchObject({ type: 'Item', isArray: true });
      expect(prop('Arr')).toMatchObject({ type: 'Item', isArray: true });
    });

    it('handles qualified dictionaries, including qualified values', async () => {
      const { prop } = await parseFoo(`
        public System.Collections.Generic.Dictionary<string, Domain.Item> Map { get; set; }
        public Dictionary<System.Guid, List<Domain.Item>> Nested { get; set; }
      `);
      expect(prop('Map')!.type).toBe('Record<string, Item>');
      expect(prop('Nested')!.type).toBe('Record<string, Item[]>');
    });

    it('maps qualified BCL types to their TS primitives', async () => {
      const { prop } = await parseFoo(`
        public System.Guid Id { get; set; }
        public System.DateTime At { get; set; }
        public System.String Name { get; set; }
      `);
      expect(prop('Id')!.type).toBe('string');
      expect(prop('At')!.type).toBe('string');
      expect(prop('Name')).toBeDefined();
    });

    it('supports `global::` prefixes', async () => {
      const { prop } = await parseFoo(`
        public global::Domain.Item G { get; set; }
        public List<global::Domain.Item> GL { get; set; }
      `);
      expect(prop('G')!.type).toBe('Item');
      expect(prop('GL')).toMatchObject({ type: 'Item', isArray: true });
    });

    it('handles qualified types inside tuples', async () => {
      const { prop } = await parseFoo(`
        public (Domain.Item Item, System.Guid Id) Pair { get; set; }
      `);
      expect(prop('Pair')!.type).toBe('{ item: Item; id: string }');
    });

    it('works for init-only, expression-bodied and block-getter properties', async () => {
      const { prop } = await parseFoo(`
        public Domain.Item Init { get; init; }
        public Domain.Item Expr => Init;
        public Domain.Item Block { get { return Init; } }
      `);
      for (const n of ['Init', 'Expr', 'Block']) {
        expect(prop(n)).toMatchObject({ type: 'Item' });
      }
    });

    it('still honours attributes on qualified properties', async () => {
      const { prop } = await parseFoo(`
        [Obsolete("Use B")]
        public List<Domain.Item> A { get; set; }
        [TypeIgnore]
        public Domain.Item Hidden { get; set; }
        [TypeAs("Date")]
        public System.DateTime When { get; set; }
      `);
      expect(prop('A')).toMatchObject({ type: 'Item', isArray: true, isDeprecated: true, deprecationMessage: 'Use B' });
      expect(prop('Hidden')).toBeUndefined();
      expect(prop('When')!.type).toBe('Date');
    });

    it('does not mangle simple generics or values containing dots in defaults', async () => {
      const { prop } = await parseFoo(`
        public List<string> Tags { get; set; } = new();
        public decimal Price { get; set; } = 1.5m;
        public string Url { get; set; } = "a.b.c";
      `);
      expect(prop('Tags')).toMatchObject({ type: 'string', isArray: true });
      expect(prop('Price')!.type).toBe('number');
      expect(prop('Url')!.type).toBe('string');
    });

    it('supports qualified types in record primary constructors', async () => {
      const { csproj } = makeTempProject(`
        namespace Test {
          [TypeSharp]
          public record Rec(List<Domain.Common.Item> Items, Domain.Common.Item? Main);
        }
      `);
      const results = await parseCSharpFiles(mergeWithDefaults({ source: csproj, output: '/tmp/out' }));
      const rec = results.flatMap(r => r.classes).find(c => c.name === 'Rec')!;
      expect(rec.properties.find(p => p.name === 'Items')).toMatchObject({ type: 'Item', isArray: true });
      expect(rec.properties.find(p => p.name === 'Main')).toMatchObject({ type: 'Item', isNullable: true });
    });
  });

  describe('generation', () => {
    it('emits `Item[]` and a cross-file import for a qualified reference', async () => {
      const { csproj } = makeTempProjectWithFiles({
        'Item.cs': `namespace Domain.Common { [TypeSharp] public class Item { public int Id { get; set; } } }`,
        'Holder.cs': `namespace App { [TypeSharp] public class Holder {
          public List<Domain.Common.Item> Items { get; set; } = [];
          public Domain.Common.Item? Main { get; set; }
        } }`,
      });
      const outputPath = fs.mkdtempSync(path.join(os.tmpdir(), 'ts-out-'));
      const config = mergeWithDefaults({ source: csproj, output: outputPath, naming: 'camel' });

      const results = await parseCSharpFiles(config);
      generateTypeScriptFiles(config, results);

      const holder = fs.readFileSync(path.join(outputPath, 'holder.ts'), 'utf8');
      expect(holder).toContain('items: Item[];');
      expect(holder).toContain('main: Item | null;');
      expect(holder).toMatch(/import type \{ Item \} from '.*item'/);
      expect(holder).not.toContain('Domain.Common');
      fs.rmSync(outputPath, { recursive: true, force: true });
    });
  });
});