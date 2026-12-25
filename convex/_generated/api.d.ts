/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as crons from "../crons.js";
import type * as demo from "../demo.js";
import type * as fixtures from "../fixtures.js";
import type * as fixturesStore from "../fixturesStore.js";
import type * as http from "../http.js";
import type * as lib_anchorParse from "../lib/anchorParse.js";
import type * as lib_anchorRest from "../lib/anchorRest.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_catalog from "../lib/catalog.js";
import type * as lib_fakeAnchor from "../lib/fakeAnchor.js";
import type * as lib_lifecycle from "../lib/lifecycle.js";
import type * as lib_liveReserve from "../lib/liveReserve.js";
import type * as lib_operator from "../lib/operator.js";
import type * as lib_optimize from "../lib/optimize.js";
import type * as lib_review from "../lib/review.js";
import type * as lib_workspace from "../lib/workspace.js";
import type * as live from "../live.js";
import type * as liveInternal from "../liveInternal.js";
import type * as liveNode from "../liveNode.js";
import type * as missions from "../missions.js";
import type * as smoke from "../smoke.js";
import type * as smokeInternal from "../smokeInternal.js";
import type * as smokeNode from "../smokeNode.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  crons: typeof crons;
  demo: typeof demo;
  fixtures: typeof fixtures;
  fixturesStore: typeof fixturesStore;
  http: typeof http;
  "lib/anchorParse": typeof lib_anchorParse;
  "lib/anchorRest": typeof lib_anchorRest;
  "lib/auth": typeof lib_auth;
  "lib/catalog": typeof lib_catalog;
  "lib/fakeAnchor": typeof lib_fakeAnchor;
  "lib/lifecycle": typeof lib_lifecycle;
  "lib/liveReserve": typeof lib_liveReserve;
  "lib/operator": typeof lib_operator;
  "lib/optimize": typeof lib_optimize;
  "lib/review": typeof lib_review;
  "lib/workspace": typeof lib_workspace;
  live: typeof live;
  liveInternal: typeof liveInternal;
  liveNode: typeof liveNode;
  missions: typeof missions;
  smoke: typeof smoke;
  smokeInternal: typeof smokeInternal;
  smokeNode: typeof smokeNode;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
