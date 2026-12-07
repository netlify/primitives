# Changelog

## [0.2.0](https://github.com/netlify/primitives/compare/sandbox-v0.1.7...sandbox-v0.2.0) (2026-12-07)


### ⚠ BREAKING CHANGES

* **sandbox:** refer to sandboxes by name only ([#901](https://github.com/netlify/primitives/issues/901))

### Features

* **sandbox:** add range reads to files ([#900](https://github.com/netlify/primitives/issues/900)) ([bf68c38](https://github.com/netlify/primitives/commit/bf68c388db309f72ce00a7151ecb42b7788d849d))
* **sandbox:** refer to sandboxes by name only ([#901](https://github.com/netlify/primitives/issues/901)) ([cfc75dc](https://github.com/netlify/primitives/commit/cfc75dc592281b363f52fa0ead4b59bc0027e5f7))
* **sandbox:** use control tokens ([#897](https://github.com/netlify/primitives/issues/897)) ([68f5931](https://github.com/netlify/primitives/commit/68f59311c747dc7356a1560922f0169bcd01923c))


### Bug Fixes

* **sandbox:** read all process output after the exit ([#899](https://github.com/netlify/primitives/issues/899)) ([ea920b2](https://github.com/netlify/primitives/commit/ea920b2c7822188bbb96f18f39e97607fead3937))

## [0.1.7](https://github.com/netlify/primitives/compare/sandbox-v0.1.6...sandbox-v0.1.7) (2026-12-04)


### Features

* **sandbox:** expose `aiGateway` config property ([#891](https://github.com/netlify/primitives/issues/891)) ([327f943](https://github.com/netlify/primitives/commit/327f943cfece0f96563a04021684b011677692b6))

## [0.1.6](https://github.com/netlify/primitives/compare/sandbox-v0.1.5...sandbox-v0.1.6) (2026-12-03)


### Features

* **sandbox:** accept environment variables when creating a sandbox ([#886](https://github.com/netlify/primitives/issues/886)) ([55680a5](https://github.com/netlify/primitives/commit/55680a52c6e9fb0ce9907894d86cfa5686f3ce1e))
* **sandbox:** expose sandbox ports ([#890](https://github.com/netlify/primitives/issues/890)) ([1edea27](https://github.com/netlify/primitives/commit/1edea279efe8b3616b819caa0e5f166f32f3699f))


### Bug Fixes

* **sandbox:** update comment ([#889](https://github.com/netlify/primitives/issues/889)) ([202486f](https://github.com/netlify/primitives/commit/202486f464f45953e4f6d9e596137c698514d016))

## [0.1.5](https://github.com/netlify/primitives/compare/sandbox-v0.1.4...sandbox-v0.1.5) (2026-11-26)


### Features

* **sandbox:** add command timeouts and `created` flag ([#884](https://github.com/netlify/primitives/issues/884)) ([69c2707](https://github.com/netlify/primitives/commit/69c2707250d84bf8440d835583fc381383888df1))

## [0.1.4](https://github.com/netlify/primitives/compare/sandbox-v0.1.3...sandbox-v0.1.4) (2026-11-26)


### Features

* **sandbox:** use the files endpoints ([#880](https://github.com/netlify/primitives/issues/880)) ([ff96806](https://github.com/netlify/primitives/commit/ff9680691837b02cea967ca9b41bdebf5a7ecf22))

## [0.1.3](https://github.com/netlify/primitives/compare/sandbox-v0.1.2...sandbox-v0.1.3) (2026-11-24)


### Bug Fixes

* **sandbox:** improve interpolation of `$` function ([#876](https://github.com/netlify/primitives/issues/876)) ([f1f7595](https://github.com/netlify/primitives/commit/f1f7595b48f70b5e6ee239db02ba956f6d660052))

## [0.1.2](https://github.com/netlify/primitives/compare/sandbox-v0.1.1...sandbox-v0.1.2) (2026-11-23)


### Features

* add Sandbox SDK ([#869](https://github.com/netlify/primitives/issues/869)) ([6a10e39](https://github.com/netlify/primitives/commit/6a10e3918292b22ff93b5b99bc319f47a4bd7aae))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @netlify/runtime-utils bumped from 3.0.1 to 3.1.0

## [0.1.1](https://github.com/netlify/primitives/compare/sandbox-v0.1.0...sandbox-v0.1.1) (2026-11-23)


### Features

* add sandbox package ([#870](https://github.com/netlify/primitives/issues/870)) ([571f059](https://github.com/netlify/primitives/commit/571f0590043ba807c3d205987988ea85dc1589ec))
* Adds W3C trace context propagation to tracer provider ([#471](https://github.com/netlify/primitives/issues/471)) ([afe4656](https://github.com/netlify/primitives/commit/afe4656df5c3bed13ae8c3357205c07efa27c698))
