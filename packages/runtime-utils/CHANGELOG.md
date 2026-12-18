# Changelog

## [3.2.1](https://github.com/netlify/primitives/compare/runtime-utils-v3.2.0...runtime-utils-v3.2.1) (2026-12-18)


### Bug Fixes

* remove `redirectToSignIn` helper ([#921](https://github.com/netlify/primitives/issues/921)) ([356e057](https://github.com/netlify/primitives/commit/356e0578a546d7d983362ae4b38e544564dd92aa))

## [3.2.0](https://github.com/netlify/primitives/compare/runtime-utils-v3.1.0...runtime-utils-v3.2.0) (2026-12-17)


### Features

* add `redirectToSignIn` helper ([#918](https://github.com/netlify/primitives/issues/918)) ([687d1cb](https://github.com/netlify/primitives/commit/687d1cb9d2c05a4fc23b2912138544e489df21af))
* **sandbox:** add a timeout option to `getSandbox` ([#912](https://github.com/netlify/primitives/issues/912)) ([f074ab5](https://github.com/netlify/primitives/commit/f074ab5a61217d3060a1a8fd8092c74125074cd7))

## [3.1.0](https://github.com/netlify/primitives/compare/runtime-utils-v3.0.1...runtime-utils-v3.1.0) (2026-11-23)


### Features

* add Sandbox SDK ([#869](https://github.com/netlify/primitives/issues/869)) ([6a10e39](https://github.com/netlify/primitives/commit/6a10e3918292b22ff93b5b99bc319f47a4bd7aae))

## [3.0.1](https://github.com/netlify/primitives/compare/runtime-utils-v3.0.0...runtime-utils-v3.0.1) (2026-11-06)


### Bug Fixes

* **docs:** add consistent readme to all packages ([#851](https://github.com/netlify/primitives/issues/851)) ([9103982](https://github.com/netlify/primitives/commit/9103982f89983c36f02557b0403bba98e6252d8e))

## [3.0.0](https://github.com/netlify/primitives/compare/runtime-utils-v2.3.0...runtime-utils-v3.0.0) (2026-08-18)


### ⚠ BREAKING CHANGES

* require Node.js 22.12 or newer ([#745](https://github.com/netlify/primitives/issues/745))

### Miscellaneous Chores

* require Node.js 22.12 or newer ([#745](https://github.com/netlify/primitives/issues/745)) ([097cbb0](https://github.com/netlify/primitives/commit/097cbb0c0abaf96e667ff3b2cae25909e048ce5f))

## [2.3.0](https://github.com/netlify/primitives/compare/runtime-utils-v2.2.1...runtime-utils-v2.3.0) (2026-02-06)


### Features

* move `getEnvironment` to `runtime-utils` ([#579](https://github.com/netlify/primitives/issues/579)) ([639ba5f](https://github.com/netlify/primitives/commit/639ba5f5d5659bcf96894dc627a87af42c8fc19f))

## [2.2.1](https://github.com/netlify/primitives/compare/runtime-utils-v2.2.0...runtime-utils-v2.2.1) (2025-11-04)


### Bug Fixes

* add CJS support to @netlify/runtime-utils to fix ERR_REQUIRE_ESM ([#510](https://github.com/netlify/primitives/issues/510)) ([a6c3a26](https://github.com/netlify/primitives/commit/a6c3a268d13fc60849f16b5cba6064710366c096)), closes [#437](https://github.com/netlify/primitives/issues/437)

## [2.2.0](https://github.com/netlify/primitives/compare/runtime-utils-v2.1.0...runtime-utils-v2.2.0) (2025-10-10)


### Features

* Adds W3C trace context propagation to tracer provider ([#471](https://github.com/netlify/primitives/issues/471)) ([afe4656](https://github.com/netlify/primitives/commit/afe4656df5c3bed13ae8c3357205c07efa27c698))

## [2.1.0](https://github.com/netlify/primitives/compare/runtime-utils-v2.0.0...runtime-utils-v2.1.0) (2025-06-02)


### Features

* add support for edge functions ([#233](https://github.com/netlify/primitives/issues/233)) ([c80d77d](https://github.com/netlify/primitives/commit/c80d77ddf59e394f9d8a84a96275c25c1b9aefc0))


### Bug Fixes

* ensure valid 18.14.0+ dependencies ([#254](https://github.com/netlify/primitives/issues/254)) ([09dd0d8](https://github.com/netlify/primitives/commit/09dd0d8e1ab0c028eee8715b05307d8961b28463))

## [2.0.0](https://github.com/netlify/primitives/compare/runtime-utils-v1.3.1...runtime-utils-v2.0.0) (2025-05-28)


### ⚠ BREAKING CHANGES

* fix `engines.node` ([#210](https://github.com/netlify/primitives/issues/210))

### Build System

* fix `engines.node` ([#210](https://github.com/netlify/primitives/issues/210)) ([5604545](https://github.com/netlify/primitives/commit/56045450d0f6c24988a8956c1946209bda4502bc))

## [1.3.1](https://github.com/netlify/primitives/compare/runtime-utils-v1.3.0...runtime-utils-v1.3.1) (2025-05-09)


### Bug Fixes

* fix package settings and add publint ([#180](https://github.com/netlify/primitives/issues/180)) ([dc093b4](https://github.com/netlify/primitives/commit/dc093b4bece80c79b73981602033e60497f87aa4))

## [1.3.0](https://github.com/netlify/primitives/compare/runtime-utils-v1.2.0...runtime-utils-v1.3.0) (2025-05-07)


### Features

* add separate package for types ([#175](https://github.com/netlify/primitives/issues/175)) ([bb70188](https://github.com/netlify/primitives/commit/bb7018856ebda7a52ccff291cb306478e2853468))

## [1.2.0](https://github.com/netlify/primitives/compare/runtime-utils-v1.1.0...runtime-utils-v1.2.0) (2025-05-06)


### Features

* make `fetchWithCache` use `waitUntil` if available ([#161](https://github.com/netlify/primitives/issues/161)) ([dd9b7fd](https://github.com/netlify/primitives/commit/dd9b7fd5d0bd8b236d446d3211bfe880fedf4887))

## [1.1.0](https://github.com/netlify/primitives/compare/runtime-utils-v1.0.0...runtime-utils-v1.1.0) (2025-05-02)


### Features

* add `runtime` and `runtime-utils` packages ([#150](https://github.com/netlify/primitives/issues/150)) ([be2cbf0](https://github.com/netlify/primitives/commit/be2cbf05cd3b73a795b54f94b7f51dacbcf6ef34))

## Changelog
