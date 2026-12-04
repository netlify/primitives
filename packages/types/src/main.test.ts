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

  expectTypeOf<EdgeFunctionContext>().toHaveProperty('next')
  expectTypeOf<EdgeFunctionContext>().toHaveProperty('params')

  expectTypeOf<ServerContext>().not.toHaveProperty('next')
  expectTypeOf<ServerContext>().not.toHaveProperty('params')
  expectTypeOf<ServerContext>().not.toHaveProperty('rewrite')
  expectTypeOf<ServerContext>().not.toHaveProperty('json')
  expectTypeOf<ServerContext>().not.toHaveProperty('log')
  expectTypeOf<ServerContext['deploy']>().toHaveProperty('branch')
})

test('Context has the members of every kind of compute', () => {
  expectTypeOf<Context>().toExtend<FunctionContext>()
  expectTypeOf<Context>().toExtend<EdgeFunctionContext>()
  expectTypeOf<Context>().toExtend<ServerContext>()
})

test('The global context only has the members every kind of compute shares', () => {
  type GlobalContext = NonNullable<NetlifyGlobal['context']>

  expectTypeOf<GlobalContext>().toHaveProperty('requestId')
  expectTypeOf<GlobalContext>().not.toHaveProperty('next')
  expectTypeOf<GlobalContext>().not.toHaveProperty('params')
  expectTypeOf<Context>().toExtend<GlobalContext>()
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
