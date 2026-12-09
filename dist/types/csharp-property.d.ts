/** Parsed C# property */
export interface CSharpProperty {
    name: string;
    type: string;
    isNullable: boolean;
    isArray: boolean;
    isGeneric: boolean;
    /** Whether the property is marked as obsolete/deprecated */
    isDeprecated: boolean;
    /** Optional message from [Obsolete("...")] */
    deprecationMessage?: string;
    genericType?: string;
    region?: string;
    summary?: string;
}
//# sourceMappingURL=csharp-property.d.ts.map