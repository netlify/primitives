# Changelog

## [2.0.6](https://github.com/netlify/primitives/compare/database-v2.0.5...database-v2.0.6) (2026-12-18)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @netlify/runtime-utils bumped from 3.2.0 to 3.2.1

## [2.0.5](https://github.com/netlify/primitives/compare/database-v2.0.4...database-v2.0.5) (2026-12-17)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @netlify/runtime-utils bumped from 3.1.0 to 3.2.0

## [2.0.4](https://github.com/netlify/primitives/compare/database-v2.0.3...database-v2.0.4) (2026-11-23)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @netlify/runtime-utils bumped from 3.0.1 to 3.1.0

## [2.0.3](https://github.com/netlify/primitives/compare/database-v2.0.2...database-v2.0.3) (2026-11-06)


### Bug Fixes

* **docs:** add consistent readme to all packages ([#851](https://github.com/netlify/primitives/issues/851)) ([9103982](https://github.com/netlify/primitives/commit/9103982f89983c36f02557b0403bba98e6252d8e))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @netlify/runtime-utils bumped from 3.0.0 to 3.0.1

## [2.0.2](https://github.com/netlify/primitives/compare/database-v2.0.1...database-v2.0.2) (2026-11-05)


### Bug Fixes

* **database:** fix `node-postgres` warning ([#850](https://github.com/netlify/primitives/issues/850)) ([44b818b](https://github.com/netlify/primitives/commit/44b818b93376d2623457f654d76fb09a9418ca33))

## [2.0.1](https://github.com/netlify/primitives/compare/database-v2.0.0...database-v2.0.1) (2026-09-02)


### Bug Fixes

* retry using new signed url and improve messaging for failed requests ([#768](https://github.com/netlify/primitives/issues/768)) ([884d5c9](https://github.com/netlify/primitives/commit/884d5c9f783e432b0469facdacbf0cf83788b8f5))

## [2.0.0](https://github.com/netlify/primitives/compare/database-v1.1.0...database-v2.0.0) (2026-08-18)


### ⚠ BREAKING CHANGES

* require Node.js 22.12 or newer ([#745](https://github.com/netlify/primitives/issues/745))

### Miscellaneous Chores

* require Node.js 22.12 or newer ([#745](https://github.com/netlify/primitives/issues/745)) ([097cbb0](https://github.com/netlify/primitives/commit/097cbb0c0abaf96e667ff3b2cae25909e048ce5f))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @netlify/runtime-utils bumped from 2.3.0 to 3.0.0

## [1.1.0](https://github.com/netlify/primitives/compare/database-v1.0.0...database-v1.1.0) (2026-06-22)


### Features

* **database:** support credentials rotation ([#707](https://github.com/netlify/primitives/issues/707)) ([5f5acfa](https://github.com/netlify/primitives/commit/5f5acfa973907c0ec4eabd20455715e6d75969b0))

## [1.0.0](https://github.com/netlify/primitives/compare/database-v0.7.0...database-v1.0.0) (2026-04-29)


### Features

* update error message ([#672](https://github.com/netlify/primitives/issues/672)) ([6837ca5](https://github.com/netlify/primitives/commit/6837ca5bff8b31a8969c7c624cf4176abad52252))

## [0.7.0](https://github.com/netlify/primitives/compare/database-v0.6.1...database-v0.7.0) (2026-04-20)


### Features

* **deps:** update `@neondatabase/serverless` ([#660](https://github.com/netlify/primitives/issues/660)) ([30f17d8](https://github.com/netlify/primitives/commit/30f17d8743a89cf345d65b41166e497b01f3fb14))

## [0.6.1](https://github.com/netlify/primitives/compare/database-v0.6.0...database-v0.6.1) (2026-04-15)


### Bug Fixes

* **db:** move deps back into `dependencies` ([#656](https://github.com/netlify/primitives/issues/656)) ([0dc36d4](https://github.com/netlify/primitives/commit/0dc36d4cd2ceba6a5b7a870804ba7b4a0833e254))

## [0.6.0](https://github.com/netlify/primitives/compare/database-v0.5.0...database-v0.6.0) (2026-04-14)


### Features

* **database:** add `getConnectionString` method ([#652](https://github.com/netlify/primitives/issues/652)) ([9a65377](https://github.com/netlify/primitives/commit/9a6537761a7189c43d6e9bfe65e8a443e570caec))

## [0.5.0](https://github.com/netlify/primitives/compare/database-v0.4.0...database-v0.5.0) (2026-04-13)


### Features

* rename database package ([#649](https://github.com/netlify/primitives/issues/649)) ([bbe80bb](https://github.com/netlify/primitives/commit/bbe80bb31eedb74d08c08f35cd21f1360b9eb41f))

## [0.4.0](https://github.com/netlify/primitives/compare/db-v0.3.0...db-v0.4.0) (2026-03-19)


### Features

* move db drivers to `peerDependencies` ([#632](https://github.com/netlify/primitives/issues/632)) ([4ac68a9](https://github.com/netlify/primitives/commit/4ac68a9b6071a64ff6df52dbeaffda9f28f54b88))

## [0.3.0](https://github.com/netlify/primitives/compare/db-v0.2.0...db-v0.3.0) (2026-03-03)


### Features

* **db:** configure WebSocket constructor automatically ([#603](https://github.com/netlify/primitives/issues/603)) ([9495c25](https://github.com/netlify/primitives/commit/9495c259f1690fd364990858104d165033a470bc))

## [0.2.0](https://github.com/netlify/primitives/compare/db-v0.1.0...db-v0.2.0) (2026-03-02)


### Features

* expose driver in `getDatabase` ([#601](https://github.com/netlify/primitives/issues/601)) ([eec2587](https://github.com/netlify/primitives/commit/eec2587bbd0dc6de7aa082f71509e0341353127a))

## [0.1.0](https://github.com/netlify/primitives/compare/db-v0.0.1...db-v0.1.0) (2026-02-16)


### Features

* add `db` package ([#581](https://github.com/netlify/primitives/issues/581)) ([b60a313](https://github.com/netlify/primitives/commit/b60a313bd9ba19fd5deced4736012c3d7c7fe842))
* Adds W3C trace context propagation to tracer provider ([#471](https://github.com/netlify/primitives/issues/471)) ([afe4656](https://github.com/netlify/primitives/commit/afe4656df5c3bed13ae8c3357205c07efa27c698))
* update `@netlify/db` version ([#589](https://github.com/netlify/primitives/issues/589)) ([a0da26e](https://github.com/netlify/primitives/commit/a0da26e41f2c72ef22233968b139663b5d7dea79))
