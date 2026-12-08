import { CSharpProperty } from "./csharp-property.js";
/** Parsed C# class, record, or enum */
export interface CSharpClass {
    name: string;
    originalName?: string;
    properties: CSharpProperty[];
    inheritsFrom?: string;
    isEnum: boolean;
    enumValues?: string[];
    enumValueSummaries?: Record<string, string>;
    /** Whether the source type was a C# record (record class / record struct / positional record) */
    isRecord: boolean;
    /** Whether the enum should be generated as a const + union type instead of a TS enum */
    isUnion?: boolean;
    genericParameters?: string[];
    baseClassGenerics?: string[];
    summary?: string;
    isDeprecated?: boolean;
    deprecationMessage?: string;
}
//# sourceMappingURL=csharp-class.d.ts.map