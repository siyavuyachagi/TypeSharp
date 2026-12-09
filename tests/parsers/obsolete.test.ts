import { describe, it, expect, afterAll } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { parseCSharpFiles } from '../../src/parser';
import { makeTempProject, cleanupTempProjects } from './_utils';
import { mergeWithDefaults } from '../../src/core';
import { generateTypeScriptFiles } from '../../src/generator';

describe('[Obsolete] support', () => {
  it('marks a property with [Obsolete] as deprecated', async () => {
    const { csproj } = makeTempProject(`
      using System;
      namespace Test {
        [TypeSharp]
        public class Foo {
          public string Name { get; set; }
          [Obsolete]
          public string OldName { get; set; }
        }
      }
    `);

    const results = await parseCSharpFiles(mergeWithDefaults({ source: csproj, output: '/tmp/out' }));
    const foo = results.flatMap(r => r.classes).find(c => c.name === 'Foo');
    expect(foo).toBeDefined();

    const oldName = foo!.properties.find(p => p.name === 'OldName');
    expect(oldName?.isDeprecated).toBe(true);
    expect(oldName?.deprecationMessage).toBeUndefined();
  });

  it('captures the deprecation message from [Obsolete("...")]', async () => {
    const { csproj } = makeTempProject(`
      using System;
      namespace Test {
        [TypeSharp]
        public class Bar {
          [Obsolete("Use NewField instead.")]
          public string OldField { get; set; }
          public string NewField { get; set; }
        }
      }
    `);

    const results = await parseCSharpFiles(mergeWithDefaults({ source: csproj, output: '/tmp/out' }));
    const bar = results.flatMap(r => r.classes).find(c => c.name === 'Bar');
    const oldField = bar!.properties.find(p => p.name === 'OldField');

    expect(oldField?.isDeprecated).toBe(true);
    expect(oldField?.deprecationMessage).toBe('Use NewField instead.');
  });

  it('does NOT mark a normal property as deprecated', async () => {
    const { csproj } = makeTempProject(`
      namespace Test {
        [TypeSharp]
        public class Baz {
          public string ActiveField { get; set; }
        }
      }
    `);

    const results = await parseCSharpFiles(mergeWithDefaults({ source: csproj, output: '/tmp/out' })) ;
    const baz = results.flatMap(r => r.classes).find(c => c.name === 'Baz');
    const active = baz!.properties.find(p => p.name === 'ActiveField');

    expect(active?.isDeprecated).toBe(false);
  });

  it('handles [Obsolete] on expression-bodied property', async () => {
    const { csproj } = makeTempProject(`
      namespace Test {
        [TypeSharp]
        public class Computed {
          public string First { get; set; }
          [Obsolete("Use First.")]
          public string Full => First;
        }
      }
    `);

    const results = await parseCSharpFiles(mergeWithDefaults({ source: csproj, output: '/tmp/out' }));
    const cls = results.flatMap(r => r.classes).find(c => c.name === 'Computed');
    const full = cls!.properties.find(p => p.name === 'Full');

    expect(full?.isDeprecated).toBe(true);
    expect(full?.deprecationMessage).toBe('Use First.');
  });

  it('does NOT bleed @deprecated onto properties after a deprecated one', async () => {
    const { csproj } = makeTempProject(`
      using System;
      namespace Test {
        [TypeSharp]
        public class Bleed {
          public string First { get; set; }
          [Obsolete("Old")]
          public string OldField { get; set; }
          public string AfterOld { get; set; }
          public string AlsoAfter { get; set; }
        }
      }
    `);

    const results = await parseCSharpFiles(mergeWithDefaults({ source: csproj, output: '/tmp/out' }));
    const cls = results.flatMap(r => r.classes).find(c => c.name === 'Bleed');
    expect(cls).toBeDefined();

    expect(cls!.properties.find(p => p.name === 'First')?.isDeprecated).toBe(false);
    expect(cls!.properties.find(p => p.name === 'OldField')?.isDeprecated).toBe(true);
    expect(cls!.properties.find(p => p.name === 'AfterOld')?.isDeprecated).toBe(false);
    expect(cls!.properties.find(p => p.name === 'AlsoAfter')?.isDeprecated).toBe(false);
  });

  it('marks a deprecated class as deprecated and captures the message', async () => {
    const { csproj } = makeTempProject(`
      using System;
      namespace Test {
        [Obsolete("Use Replacement instead.")]
        [TypeSharp]
        public class LegacyClass {
          public string Name { get; set; }
        }
      }
    `);

    const results = await parseCSharpFiles(mergeWithDefaults({ source: csproj, output: '/tmp/out' }));
    const cls = results.flatMap(r => r.classes).find(c => c.name === 'LegacyClass');

    expect(cls?.isDeprecated).toBe(true);
    expect(cls?.deprecationMessage).toBe('Use Replacement instead.');
  });

  it('marks a deprecated enum as deprecated in both standard and union modes', async () => {
    const { csproj } = makeTempProject(`
      using System;
      namespace Test {
        [TypeSharp]
        [Obsolete("Use NewStatus instead.")]
        public enum LegacyStatus {
          Old,
          Legacy
        }

        [TypeSharp, Union]
        [Obsolete]
        public enum LegacyUnionStatus {
          Old,
          Legacy
        }
      }
    `);

    const results = await parseCSharpFiles(mergeWithDefaults({ source: csproj, output: '/tmp/out' }));
    const classes = results.flatMap(r => r.classes);
    const status = classes.find(c => c.name === 'LegacyStatus');
    const unionStatus = classes.find(c => c.name === 'LegacyUnionStatus');

    expect(status?.isDeprecated).toBe(true);
    expect(status?.deprecationMessage).toBe('Use NewStatus instead.');
    expect(unionStatus?.isDeprecated).toBe(true);
    expect(unionStatus?.deprecationMessage).toBeUndefined();
  });

  it('generates @deprecated declaration comments for classes and enums', async () => {
    const { csproj } = makeTempProject(`
      using System;
      namespace Test {
        [Obsolete("Use Replacement instead.")]
        [TypeSharp]
        public class LegacyClass {
          public string Name { get; set; }
        }

        [TypeSharp]
        [Obsolete]
        public enum LegacyStatus {
          Old,
          Legacy
        }
      }
    `);
    const output = path.join(path.dirname(csproj), 'generated-output');
    const config = mergeWithDefaults({ source: csproj, output });
    const results = await parseCSharpFiles(config);

    generateTypeScriptFiles(config, results);

    const generatedFiles = fs.readdirSync(output).filter(file => file.endsWith('.ts'));
    const content = generatedFiles
      .map(file => fs.readFileSync(path.join(output, file), 'utf-8'))
      .join('\n');

    expect(content).toContain('/** @deprecated Use Replacement instead. */');
    expect(content).toContain('/** @deprecated */');
    expect(content).toContain('export interface LegacyClass');
    expect(content).toContain('export enum LegacyStatus');
  });
});

afterAll(() => cleanupTempProjects());
