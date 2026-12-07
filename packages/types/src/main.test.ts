import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, expectTypeOf, test } from 'vitest'

import type {
  Context,
  EdgeFunctionContext,
  FunctionContext,
  NetlifyGlobal,
  ServerContext,
  ServerRegion,
  ServerSize,
} from './main.js'
import * as main from './main.js'

test('Exports types', () => {
  expectTypeOf<Context>().toExtend<object>()
  expectTypeOf<NetlifyGlobal>().toExtend<object>()
})

test('Each kind of compute has the context members its docs list', () => {
  expectTypeOf<FunctionContext>().toHaveProperty('params')
  expectTypeOf<FunctionContext>().not.toHaveProperty('next')
  expectTypeOf<FunctionContext['deploy']>().toHaveProperty('branch')

  expectTypeOf<EdgeFunctionContext>().toHaveProperty('next')
  expectTypeOf<EdgeFunctionContext>().toHaveProperty('params')

  expectTypeOf<ServerContext>().not.toHaveProperty('next')
  expectTypeOf<ServerContext>().not.toHaveProperty('params')
  expectTypeOf<ServerContext>().toHaveProperty('rewrite')
  expectTypeOf<ServerContext>().toHaveProperty('json')
  expectTypeOf<ServerContext>().toHaveProperty('log')
  expectTypeOf<ServerContext['deploy']>().toHaveProperty('branch')
})

test('Context has the members of every kind of compute', () => {
  expectTypeOf<Context>().toExtend<FunctionContext>()
  expectTypeOf<Context>().toExtend<EdgeFunctionContext>()
  expectTypeOf<Context>().toExtend<ServerContext>()
})

test('The global context keeps the members of every kind of compute', () => {
  expectTypeOf<NetlifyGlobal['context']>().toEqualTypeOf<Context | null>()
  expectTypeOf<NonNullable<NetlifyGlobal['context']>>().toHaveProperty('next')
})

test('Server regions and sizes are the ones servers run on', () => {
  expectTypeOf<ServerRegion>().toEqualTypeOf<'cmh' | 'fra'>()
  expectTypeOf<ServerSize>().toEqualTypeOf<'small' | 'medium' | 'large'>()
})

test('Does not export runtime code', () => {
  expect(Object.keys(main)).toStrictEqual([])
})

test('Does not have dependencies', async () => {
  const packageJSONPath = resolve(fileURLToPath(import.meta.url), '../../package.json')
  const packageJSON = await readFile(packageJSONPath, 'utf8')
  const { dependencies = {} } = JSON.parse(packageJSON)

  expect(dependencies).toStrictEqual({})
})
