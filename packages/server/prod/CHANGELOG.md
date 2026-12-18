# Changelog

## [0.2.4](https://github.com/netlify/primitives/compare/server-v0.2.3...server-v0.2.4) (2026-12-18)


### Features

* **server:** pass the requests in flight to health check hooks ([#923](https://github.com/netlify/primitives/issues/923)) ([43b42a8](https://github.com/netlify/primitives/commit/43b42a8151446d4d9c5bb4feb23d9ea79b00cfd1))

## [0.2.3](https://github.com/netlify/primitives/compare/server-v0.2.2...server-v0.2.3) (2026-12-18)


### Bug Fixes

* remove `redirectToSignIn` helper ([#921](https://github.com/netlify/primitives/issues/921)) ([356e057](https://github.com/netlify/primitives/commit/356e0578a546d7d983362ae4b38e544564dd92aa))

## [0.2.2](https://github.com/netlify/primitives/compare/server-v0.2.1...server-v0.2.2) (2026-12-17)


### Features

* add `redirectToSignIn` helper ([#918](https://github.com/netlify/primitives/issues/918)) ([687d1cb](https://github.com/netlify/primitives/commit/687d1cb9d2c05a4fc23b2912138544e489df21af))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @netlify/runtime-utils bumped from 3.1.0 to 3.2.0
    * @netlify/types bumped from 4.0.0 to 4.1.0

## [0.2.1](https://github.com/netlify/primitives/compare/server-v0.2.0...server-v0.2.1) (2026-12-11)


### Features

* **server:** add `stickySessions` config property ([#895](https://github.com/netlify/primitives/issues/895)) ([ad0fd1a](https://github.com/netlify/primitives/commit/ad0fd1aeef87d0fc1b04ba295e1be37a59d19d4f))

## [0.2.0](https://github.com/netlify/primitives/compare/server-v0.1.6...server-v0.2.0) (2026-12-10)


### ⚠ BREAKING CHANGES

* give functions, edge functions and servers their own context type ([#888](https://github.com/netlify/primitives/issues/888))

### Features

* give functions, edge functions and servers their own context type ([#888](https://github.com/netlify/primitives/issues/888)) ([5f848d2](https://github.com/netlify/primitives/commit/5f848d268647c922ee3aba076b7e67dfb5de4017))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @netlify/types bumped from 3.3.1 to 4.0.0

## [0.1.6](https://github.com/netlify/primitives/compare/server-v0.1.5...server-v0.1.6) (2026-11-06)


### Bug Fixes

* **docs:** add consistent readme to all packages ([#851](https://github.com/netlify/primitives/issues/851)) ([9103982](https://github.com/netlify/primitives/commit/9103982f89983c36f02557b0403bba98e6252d8e))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @netlify/types bumped from 3.3.0 to 3.3.1

## [0.1.5](https://github.com/netlify/primitives/compare/server-v0.1.4...server-v0.1.5) (2026-10-30)


### Features

* **server:** add `getWebSockets` + `drained` parameter ([#828](https://github.com/netlify/primitives/issues/828)) ([021aa04](https://github.com/netlify/primitives/commit/021aa0429a198b54c0bd50b503475050a955524b))

## [0.1.4](https://github.com/netlify/primitives/compare/server-v0.1.3...server-v0.1.4) (2026-10-27)


### Features

* **server:** add `scale` configuration property ([#818](https://github.com/netlify/primitives/issues/818)) ([39872a7](https://github.com/netlify/primitives/commit/39872a7587ff66aaaee46c503be73cf6a0318d09))

## [0.1.3](https://github.com/netlify/primitives/compare/server-v0.1.2...server-v0.1.3) (2026-10-20)


### Features

* add `excludedPath` and `size` to server config ([#807](https://github.com/netlify/primitives/issues/807)) ([1a97513](https://github.com/netlify/primitives/commit/1a97513de4233f8d581246b011e448c6a708390f))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @netlify/types bumped from 3.2.0 to 3.3.0

## [0.1.2](https://github.com/netlify/primitives/compare/server-v0.1.1...server-v0.1.2) (2026-09-30)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @netlify/types bumped from 3.1.0 to 3.2.0

## [0.1.1](https://github.com/netlify/primitives/compare/server-v0.1.0...server-v0.1.1) (2026-09-30)


### Features

* add `@netlify/server` ([#794](https://github.com/netlify/primitives/issues/794)) ([e6f4217](https://github.com/netlify/primitives/commit/e6f421784c9b09d11fdd40cea69315a37bcf4d0f))
* Adds W3C trace context propagation to tracer provider ([#471](https://github.com/netlify/primitives/issues/471)) ([afe4656](https://github.com/netlify/primitives/commit/afe4656df5c3bed13ae8c3357205c07efa27c698))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @netlify/types bumped from 3.0.0 to 3.1.0
