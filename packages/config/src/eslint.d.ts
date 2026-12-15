import type { Linter } from "eslint";

export interface CreateConfigOptions {
  tsconfigRootDir: string;
  react?: boolean;
}

export declare function createConfig(options: CreateConfigOptions): Linter.Config[];
