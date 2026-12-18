import { readdirSync } from "node:fs"

import checkFile from "eslint-plugin-check-file"
import eslintConfigPrettier from "eslint-config-prettier"
import nextVitals from "eslint-config-next/core-web-vitals"
import nextTs from "eslint-config-next/typescript"

const namingConvention = [
  "error",
  {
    selector: "default",
    format: ["camelCase"],
    leadingUnderscore: "allow",
    trailingUnderscore: "forbid",
  },

  {
    selector: "variable",
    format: ["camelCase", "UPPER_CASE", "PascalCase"],
    leadingUnderscore: "allow",
  },

  { selector: "function", format: ["camelCase", "PascalCase"] },

  { selector: "variable", modifiers: ["destructured"], format: null },

  { selector: "parameter", format: ["camelCase"], leadingUnderscore: "allow" },

  { selector: "import", format: ["camelCase", "PascalCase"] },

  { selector: "typeLike", format: ["PascalCase"] },

  {
    selector: "interface",
    format: ["PascalCase"],
    custom: { regex: "^I[A-Z]", match: false },
  },

  { selector: "enumMember", format: ["UPPER_CASE", "PascalCase"] },

  // Properties keep whatever shape the data has (Prisma snake_case, API payloads, headers...)
  {
    selector: [
      "objectLiteralProperty",
      "typeProperty",
      "objectLiteralMethod",
      "typeMethod",
    ],
    format: null,
  },
]

// Which areas each area may import (their shared/ only), besides itself
const areaDeps = {
  admin: ["exams", "deferred-exams"],
  archiving: [],
  crep: ["exams"],
  "deferred-exams": [],
  exams: [],
}

const areasDir = `${import.meta.dirname}/src/areas`
const foldersOf = (dir) =>
  readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)

for (const area of foldersOf(areasDir)) {
  if (!(area in areaDeps)) {
    throw new Error(`eslint.config.mjs: add the area "${area}" to areaDeps.`)
  }
}

const areaZones = Object.entries(areaDeps).flatMap(([area, deps]) => [
  {
    target: `./src/areas/${area}`,
    from: "./src/areas",
    except: [area, ...deps.map((dep) => `${dep}/shared`)].map((n) => `./${n}`),
    message: deps.length
      ? `areas/${area} may only import areas/${deps.join("/shared, areas/")}/shared.`
      : `areas/${area} must not import from another area.`,
  },
  {
    target: `./src/areas/${area}/shared`,
    from: `./src/areas/${area}`,
    except: ["./shared"],
    message: `areas/${area}/shared must not import a feature.`,
  },
  ...foldersOf(`${areasDir}/${area}`)
    .filter((feature) => feature !== "shared")
    .map((feature) => ({
      target: `./src/areas/${area}/${feature}`,
      from: `./src/areas/${area}`,
      except: ["./shared", `./${feature}`],
      message: `A feature must not import another feature: move the code to areas/${area}/shared.`,
    })),
])

const componentFiles = [
  "src/components/**/*.{jsx,tsx}",
  "src/areas/**/components/**/*.{jsx,tsx}",
]

const eslintConfig = [
  ...nextVitals,
  ...nextTs,

  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "coverage/**",
      "src/generated/**",
      "next-env.d.ts",
    ],
  },

  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/naming-convention": namingConvention,
    },
  },

  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    rules: {
      eqeqeq: ["error", "always"],
      "no-var": "error",
      "prefer-const": "error",
      "no-console": ["warn", { allow: ["warn", "error"] }],
      curly: ["error", "multi-line"],
      "object-shorthand": "error",
      "prefer-template": "warn",

      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/consistent-type-imports": [
        "warn",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],
      "@typescript-eslint/no-explicit-any": "warn",
      // New React Compiler rules from eslint-config-next 16 (react-hooks v7), kept as warnings for now
      "react-hooks/refs": "warn",
      "react-hooks/set-state-in-effect": "warn",
    },
  },

  // Standalone Node CLI scripts (CommonJS), run outside Next.js
  {
    files: ["scripts/**/*.js"],
    languageOptions: { sourceType: "commonjs" },
    rules: {
      "@typescript-eslint/no-require-imports": "off",
      "no-console": "off",
    },
  },

  // File names: components are PascalCase...
  {
    files: componentFiles,
    plugins: { "check-file": checkFile },
    rules: {
      "check-file/filename-naming-convention": [
        "error",
        { "**/*.{jsx,tsx}": "PASCAL_CASE" },
        { ignoreMiddleExtensions: true },
      ],
    },
  },

  // ...everything else in src/ and scripts/ is kebab-case
  {
    files: ["src/**/*.{js,jsx,ts,tsx}", "scripts/**/*.js"],
    ignores: componentFiles,
    plugins: { "check-file": checkFile },
    rules: {
      "check-file/filename-naming-convention": [
        "error",
        { "**/*.{js,jsx,ts,tsx}": "KEBAB_CASE" },
        { ignoreMiddleExtensions: true },
      ],
    },
  },

  // Folder names: kebab-case, except Next.js special folders ([id], (group), @slot, _private) in app/, status pages (403) and __tests__
  {
    files: ["src/**/*.{js,jsx,ts,tsx}"],
    plugins: { "check-file": checkFile },
    rules: {
      "check-file/folder-naming-convention": [
        "error",
        {
          // Routes: kebab-case, (group), [param], @slot and _private anywhere in the path; status pages (403)
          "src/app/**/!(+([0-9])|__tests__)/": "NEXT_JS_APP_ROUTER_CASE",
          "src/!(app)/**/!(__tests__)/": "KEBAB_CASE",
        },
      ],
    },
  },

  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    rules: {
      "import/order": [
        "warn",
        {
          groups: [
            "builtin", // node:fs, path...
            "external", // react, next, dayjs...
            "internal", // alias @/...
            ["parent", "sibling", "index"],
            "type",
          ],
          pathGroups: [
            { pattern: "react", group: "external", position: "before" },
            { pattern: "next/**", group: "external", position: "before" },
            { pattern: "@/**", group: "internal" },
          ],
          pathGroupsExcludedImportTypes: ["react", "type"],
          "newlines-between": "always",
          alphabetize: { order: "asc", caseInsensitive: true },
        },
      ],
      "import/no-duplicates": "warn",
      "import/newline-after-import": "warn",
    },
  },

  // Architecture: app → areas → lib / components / types
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "import/no-restricted-paths": [
        "error",
        {
          basePath: import.meta.dirname,
          zones: [
            {
              target: ["./src/lib", "./src/components", "./src/types"],
              from: ["./src/areas", "./src/app"],
              message:
                "lib/, components/ and types/ are shared: they must not import from an area or a route.",
            },
            {
              target: "./src/areas",
              from: "./src/app",
              message:
                "app/ only holds routes. Move the code you need into the area.",
            },
            // TODO - Enable once deferred-exams/shared/database.ts is split and AdminSettings no longer imports DeferredSessionManager
            // ...areaZones,
          ],
        },
      ],
    },
  },

  // Form primitives (FieldBase, etc.) are only for building the form inputs.
  // Mail internals are only used inside src/lib/mail.
  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    ignores: ["src/components/forms/**", "src/lib/mail/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["**/forms/primitives", "**/forms/primitives/**"],
              message:
                "Form primitives are building blocks for the form inputs. Use NumberInput, ChoiceCards, etc.",
            },
            {
              group: [
                "**/lib/mail/send",
                "**/lib/mail/render",
                "**/lib/mail/accounts",
              ],
              message:
                "Internal file of the mail module. Use @/lib/mail/send-template to send an email.",
            },
          ],
        },
      ],
    },
  },

  eslintConfigPrettier,
]

export default eslintConfig
