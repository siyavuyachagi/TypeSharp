import { CSharpClass } from "./csharp-class.js";

/** Result of parsing C# files */
export interface ParseResult {
  classes: CSharpClass[];
  filePath: string;
  relativePath: string;
}