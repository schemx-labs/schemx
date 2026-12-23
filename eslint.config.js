import path from 'node:path'

import js from '@eslint/js'
import { defineConfig } from 'eslint/config'
import prettier from 'eslint-config-prettier/flat'
import importPlugin from 'eslint-plugin-import'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import unusedImports from 'eslint-plugin-unused-imports'
import vue from 'eslint-plugin-vue'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import vueParser from 'vue-eslint-parser'

const rootDir = import.meta.dirname

export default defineConfig([
  // 全局忽略：与 Prettier 忽略目录对齐；eslint/vite/vitest 配置与 workflow 的跳过约定保持一致
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/coverage/**',
      '**/*.min.js',
      '**/*.d.ts',
      '**/formRuntime.js',
      '.agent/**',
      'eslint.config.js',
      '**/vite.config.ts',
      '**/vitest.config.ts',
    ],
  },

  // 推荐基础配置
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...vue.configs['flat/recommended'],

  // 通用规则（JS / TS / Vue 脚本）
  {
    files: ['**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts,vue}'],
    languageOptions: {
      ecmaVersion: 'latest',
      globals: { ...globals.browser, ...globals.node },
      parserOptions: {
        // 供 import 插件解析被引用的 .vue 文件脚本块时使用
        parser: tseslint.parser,
      },
    },
    plugins: {
      import: importPlugin,
      'unused-imports': unusedImports,
    },
    settings: {
      'import/parsers': {
        '@typescript-eslint/parser': ['.ts', '.tsx', '.mts', '.cts'],
        'vue-eslint-parser': ['.vue'],
      },
      'import/resolver': {
        typescript: {
          alwaysTryTypes: true,
          noWarnOnMultipleProjects: true,
          project: [
            './tsconfig.eslint.json',
            './scripts/tsconfig.json',
            './tsconfig.json',
            './packages/core/tsconfig.json',
            './packages/vue/tsconfig.json',
            './packages/vant/tsconfig.json',
            './packages/element-plus/tsconfig.json',
            './examples/tsconfig.json',
          ].map((project) => path.resolve(rootDir, project)),
        },
        node: {
          extensions: ['.js', '.jsx', '.ts', '.tsx', '.vue', '.d.ts'],
        },
      },
      'import/internal-regex': '^@/|^src/',
    },
    rules: {
      // 导入与未使用变量
      'sort-imports': [
        'warn',
        {
          ignoreCase: true,
          ignoreDeclarationSort: true,
          ignoreMemberSort: false,
          memberSyntaxSortOrder: ['none', 'all', 'multiple', 'single'],
          allowSeparatedGroups: true,
        },
      ],
      'import/order': [
        'warn',
        {
          groups: [
            'builtin',
            'external',
            'internal',
            'parent',
            'sibling',
            'index',
            'object',
            'type',
          ],
          'newlines-between': 'always',
          alphabetize: {
            order: 'asc',
            caseInsensitive: true,
          },
          pathGroups: [
            {
              pattern: 'vue',
              group: 'external',
              position: 'before',
            },
            {
              pattern: 'vant',
              group: 'external',
              position: 'before',
            },
            {
              pattern: '@/**',
              group: 'internal',
              position: 'after',
            },
          ],
          pathGroupsExcludedImportTypes: ['vue'],
        },
      ],
      'import/no-unresolved': ['error', { ignore: ['^virtual:'] }],
      'import/namespace': 'error',
      'import/export': 'error',
      // Vue <script setup> 编译后才生成默认导出，eslint-plugin-import 易误报；导出正确性交由 tsc/vue-tsc 检查
      'import/named': 'off',
      'import/default': 'off',
      'unused-imports/no-unused-imports': 'error',
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
      'prefer-const': 'warn',

      // TypeScript 规则
      '@typescript-eslint/no-empty-object-type': ['error', { allowInterfaces: 'always' }],
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/no-non-null-assertion': 'warn',
      '@typescript-eslint/no-namespace': 'off',
      '@typescript-eslint/no-unused-expressions': [
        'error',
        { allowShortCircuit: true, allowTernary: true },
      ],

      // JavaScript 通用规则
      'no-console': [
        'error',
        {
          allow: ['warn', 'error', 'log', 'count', 'group', 'groupEnd'],
        },
      ],
      'no-debugger': 'warn',

      // 语句逻辑间距（使用 ESLint 原生规则；与 Prettier 保留空行的行为兼容）
      'padding-line-between-statements': [
        'warn',

        // 指令声明：use strict、use client 等
        { blankLine: 'always', prev: 'directive', next: '*' },

        // 模块导入
        { blankLine: 'always', prev: ['import', 'cjs-import'], next: '*' },
        { blankLine: 'always', prev: '*', next: ['import', 'cjs-import'] },

        // 变量声明
        { blankLine: 'always', prev: ['const', 'let', 'var'], next: '*' },
        { blankLine: 'always', prev: '*', next: ['const', 'let', 'var'] },

        // 函数、类、立即执行函数
        { blankLine: 'always', prev: ['function', 'class', 'iife'], next: '*' },
        { blankLine: 'always', prev: '*', next: ['function', 'class', 'iife'] },

        // 条件判断、循环、分支、异常处理
        {
          blankLine: 'always',
          prev: ['if', 'for', 'while', 'do', 'switch', 'try'],
          next: '*',
        },
        {
          blankLine: 'always',
          prev: '*',
          next: ['if', 'for', 'while', 'do', 'switch', 'try'],
        },

        // 独立代码块与多行表达式
        { blankLine: 'always', prev: 'block-like', next: '*' },
        { blankLine: 'always', prev: '*', next: 'block-like' },
        { blankLine: 'always', prev: 'multiline-expression', next: '*' },
        { blankLine: 'always', prev: '*', next: 'multiline-expression' },

        // 模块导出
        { blankLine: 'always', prev: ['export', 'cjs-export'], next: '*' },
        { blankLine: 'always', prev: '*', next: ['export', 'cjs-export'] },

        // 返回、抛出异常、跳出循环
        {
          blankLine: 'always',
          prev: '*',
          next: ['return', 'throw', 'break', 'continue'],
        },
        { blankLine: 'always', prev: ['return', 'throw'], next: '*' },

        // 调试语句
        { blankLine: 'always', prev: 'debugger', next: '*' },
        { blankLine: 'always', prev: '*', next: 'debugger' },

        // 紧凑例外：后面的规则覆盖前面的通用规则
        { blankLine: 'any', prev: 'directive', next: 'directive' },
        {
          blankLine: 'any',
          prev: ['import', 'cjs-import'],
          next: ['import', 'cjs-import'],
        },
        { blankLine: 'any', prev: 'export', next: 'export' },
        { blankLine: 'any', prev: 'cjs-export', next: 'cjs-export' },

        // 连续空 case 标签紧贴排列，避免触发 no-fallthrough 误报
        { blankLine: 'never', prev: ['case', 'default'], next: ['case', 'default'] },
      ],

      // 类成员之间保留空行
      'lines-between-class-members': ['warn', 'always', { exceptAfterSingleLine: false }],
    },
  },

  // JSX 可访问性规则
  {
    files: ['**/*.{jsx,tsx,vue}'],
    plugins: {
      'jsx-a11y': jsxA11y,
    },
    rules: {
      ...jsxA11y.flatConfigs.recommended.rules,
      'jsx-a11y/alt-text': 'warn',
      'jsx-a11y/click-events-have-key-events': 'warn',
      'jsx-a11y/no-static-element-interactions': 'warn',
    },
  },

  // Vue 单文件组件专属规则与解析器
  {
    files: ['**/*.vue'],
    languageOptions: {
      parser: vueParser,
      parserOptions: {
        parser: tseslint.parser,
        ecmaFeatures: { jsx: true },
        extraFileExtensions: ['.vue'],
      },
    },
    rules: {
      'vue/multi-word-component-names': 'off',
      'vue/no-v-html': 'off',
      'vue/require-default-prop': 'off',
      'vue/require-prop-types': 'off',
      'vue/block-order': ['error', { order: [['script', 'template'], 'style'] }],

      // SFC 区块之间保留空行
      'vue/padding-line-between-blocks': ['warn', 'always'],

      // 相邻模板元素之间保留空行；连续单行元素保持紧凑
      'vue/padding-line-between-tags': [
        'warn',
        [
          { blankLine: 'always', prev: '*', next: '*' },
          { blankLine: 'never', prev: '*:single-line', next: '*:single-line' },
        ],
      ],

      // Vue 组件选项之间保留空行
      'vue/padding-lines-in-component-definition': [
        'warn',
        {
          betweenOptions: 'always',
          withinOption: 'always',
          groupSingleLineProperties: true,
        },
      ],
    },
  },

  // 测试文件放宽组件规则
  {
    files: ['**/__tests__/**', '**/*.test.*', '**/*.spec.*'],
    rules: {
      'vue/one-component-per-file': 'off',
      'vue/require-default-prop': 'off',
      'vue/require-prop-types': 'off',
    },
  },

  // 最后关闭与 Prettier 冲突的格式规则；引号、分号、缩进等由 .prettierrc 统一负责
  prettier,
])
