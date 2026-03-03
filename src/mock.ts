import { DEFAULT_MOCK_OPTIONS } from "./constants.js";
import type { MockOptions, MockPayload } from "./types.js";
import { findRequest, makeResponse, wildcardToRegex } from "./utils.js";
import { mock as bunMock } from "bun:test";

let ORIGINAL_FETCH: (
	request: Request | string,
	init?: RequestInit | undefined,
) => Promise<Response>;

/**
 * @description Disable real requests.
 */
let DISABLE_REAL_REQUESTS = false;

/**
 * The cache for registered mocked requests.
 */
const MOCKED_REQUESTS = new Map<RegExp, MockPayload>();

/**
 * @description Mock the fetch method.
 */
export const mock = (
	request: Request | RegExp | string,
	options: MockOptions = DEFAULT_MOCK_OPTIONS,
) => {
	const input = request instanceof Request ? request.url : request;

	// Create regex class from input.
	const regexInput =
		input instanceof RegExp
			? input
			: new RegExp(wildcardToRegex(input.toString()));

	// Check if request is already mocked.
	const isRequestMocked = [...MOCKED_REQUESTS.entries()].find(
		findRequest([regexInput.toString(), options]),
	);

	if (process.env.VERBOSE) {
		if (!isRequestMocked)
			console.debug("\x1b[1mRegistered mocked request\x1b[0m");
		else
			console.debug(
				"\x1b[1mRequest already mocked\x1b[0m \x1b[2mupdated\x1b[0m",
			);

		console.debug("\x1b[2mURL\x1b[0m", input);
		console.debug("\x1b[2mPath Pattern\x1b[0m", regexInput);
		console.debug("\x1b[2mStatus\x1b[0m", options.response?.status || 200);
		console.debug("\x1b[2mMethod\x1b[0m", options.method || "GET");
		console.debug("\n");
	}

	let payload: MockPayload;
	if (!isRequestMocked) {
		const interceptor = bunMock(() => { }) as MockPayload["interceptor"];
		Object.defineProperty(interceptor, "called", {
			get() {
				return this.mock.calls.length;
			},
		});

		payload = { options, interceptor };
		// Use regex as key.
		MOCKED_REQUESTS.set(regexInput, payload);
	} else {
		return;
	}

	if (!ORIGINAL_FETCH) {
		// Cache the original fetch method before mocking it. Might be useful in the future to clean the mock.
		ORIGINAL_FETCH = globalThis.fetch;

		// @ts-ignore
		globalThis.fetch = MOCKED_FETCH;
	}
	return payload.interceptor;
};

/**
 * @description Clear the fetch mock.
 */
export const clearMocks = () => {
	MOCKED_REQUESTS.clear();

	// Restore the original fetch method, if it was mocked.
	if (ORIGINAL_FETCH) {
		// @ts-ignore
		globalThis.fetch = ORIGINAL_FETCH.bind({});
		// @ts-ignore
		ORIGINAL_FETCH = undefined;
	}
};

/**
 * @description A mocked fetch method.
 */
const MOCKED_FETCH = async (
	request: Request | RegExp | string,
	init?: RequestInit,
) => {
	const _path =
		request instanceof Request ? request.url : request.toString();

	const _request = request instanceof Request ? request : new Request(_path);

	// When the request it fired, check if it matches a mocked request.
	const mockedRequest = [...MOCKED_REQUESTS.entries()].find(
		findRequest([_path, init]),
	);

	if (!mockedRequest) {
		// Log warning for partial matches (URL matched, but Method or Headers failed)
		const partiallyMatchedMock = [...MOCKED_REQUESTS.keys()].find(key => key.toString() === _path.toString() || _path.match(key));

		if (partiallyMatchedMock) {
			console.warn(`\x1b[33m[bun-bagel] Warning: A mock was found for URL '${_path}', but the method or headers did not match. Falling back to real network request.\x1b[0m`);
		}

		if (DISABLE_REAL_REQUESTS) return Promise.reject(makeResponse(404));

		return await ORIGINAL_FETCH(_request, init);
	};

	const payload = mockedRequest[1];
	// Call the interceptor to track the call
	payload.interceptor(_request, init);

	if (process.env.VERBOSE)
		console.debug("\x1b[2mMocked fetch called\x1b[0m", _path);

	if (payload.options.throw) throw payload.options.throw;

	const mockedStatus = payload.options.response?.status || 200;

	return makeResponse(mockedStatus, payload.options);
};

/**
 * @description Enable real requests. 
 * Once enabled, all requests will be sent to the server.
 * This is useful for testing scenarios where you want to test the real API.
 * @returns void
 */
export const enableRealRequests = () => {
	DISABLE_REAL_REQUESTS = false;
}

/**
 * @description Disable real requests.
 * Once disabled, all requests will be mocked, and unmocked requests will throw 404 error.
 * @returns void
 */
export const disableRealRequests = () => {
	DISABLE_REAL_REQUESTS = true;
}