import { CSharpClass } from "../types/csharp-class.js";

/**
 * Generate TypeScript enum
 */
export function generateEnum(cls: CSharpClass): string {
    if (cls.isUnion) {
        return generateUnionEnum(cls);
    }

    const docComment = generateDeclarationDocComment(cls);
    const values = cls.enumValues || [];
    const enumValues = values
        .map(v => {
            const summary = cls.enumValueSummaries?.[v];
            return summary
                ? `  /**\n   * ${summary}\n   */\n  ${v} = '${v}'`
                : `  ${v} = '${v}'`;
        })
        .join(',\n');

    return `${docComment}export enum ${cls.name} {\n${enumValues}\n}`;
}



/**
 * Generate a const object + union type from a [Union]-decorated enum
 */
function generateUnionEnum(cls: CSharpClass): string {
    const values = cls.enumValues || [];
    const entries = values.map(v => `  ${v}: '${v}'`).join(',\n');
    const docComment = generateDeclarationDocComment(cls);
    return [
        `${docComment}export const ${cls.name} = {\n${entries}\n} as const;`,
        ``,
        `${docComment}export type ${cls.name} = typeof ${cls.name}[keyof typeof ${cls.name}];`
    ].join('\n');
}

function generateDeclarationDocComment(cls: CSharpClass): string {
    if (!cls.isDeprecated) return '';

    return cls.deprecationMessage
        ? `/** @deprecated ${cls.deprecationMessage} */\n`
        : '/** @deprecated */\n';
}