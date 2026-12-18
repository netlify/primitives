# Changelog

## [0.2.3](https://github.com/netlify/primitives/compare/sandbox-v0.2.2...sandbox-v0.2.3) (2026-12-18)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @netlify/runtime-utils bumped from 3.2.0 to 3.2.1

## [0.2.2](https://github.com/netlify/primitives/compare/sandbox-v0.2.1...sandbox-v0.2.2) (2026-12-17)


### Features

* **sandbox:** add a timeout option to `getSandbox` ([#912](https://github.com/netlify/primitives/issues/912)) ([f074ab5](https://github.com/netlify/primitives/commit/f074ab5a61217d3060a1a8fd8092c74125074cd7))
* **sandbox:** update default timeout ([#917](https://github.com/netlify/primitives/issues/917)) ([7c45b39](https://github.com/netlify/primitives/commit/7c45b39f3f8aeb03f009c1d2fe8c1086ad0d1c99))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @netlify/runtime-utils bumped from 3.1.0 to 3.2.0

## [0.2.1](https://github.com/netlify/primitives/compare/sandbox-v0.2.0...sandbox-v0.2.1) (2026-12-09)


### Features

* **sandbox:** add `onStart` hook and `start` method ([#909](https://github.com/netlify/primitives/issues/909)) ([61b9e61](https://github.com/netlify/primitives/commit/61b9e61e4f09c0b6cb482cef0538aad6f5f4c8e6))
* **sandbox:** add `sandbox.stop()` ([#907](https://github.com/netlify/primitives/issues/907)) ([0ed5242](https://github.com/netlify/primitives/commit/0ed5242837feb984494287c4caf6924c14f1e04f))
* **sandbox:** add `waitForPort()` ([#906](https://github.com/netlify/primitives/issues/906)) ([09daf5e](https://github.com/netlify/primitives/commit/09daf5e265bf6ff947723aa69051191a47a324ba))
* **sandbox:** add preparation ID ([#910](https://github.com/netlify/primitives/issues/910)) ([a8d17b6](https://github.com/netlify/primitives/commit/a8d17b6a9a148e279fd1b3c9ece41a0a6b4ebf71))
* **sandbox:** retry requests ([#908](https://github.com/netlify/primitives/issues/908)) ([69b9ee5](https://github.com/netlify/primitives/commit/69b9ee5db06df31b3e89327680aff24f9a2bbf53))
* **sandbox:** use long polling for process output ([#902](https://github.com/netlify/primitives/issues/902)) ([193a268](https://github.com/netlify/primitives/commit/193a268d2591c0b998c7e1747d98613208517609))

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
