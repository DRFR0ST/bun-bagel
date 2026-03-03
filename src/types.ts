/**
 * @description The options for a mocked request.
 * Partial implementation of RequestInit with the addition of "data" property which value will be returned from the mock.
 */
export type MockOptions = {
	/** @deprecated use response.data */
	// biome-ignore lint/suspicious/noExplicitAny: TODO
	data?: any;
	headers?: RequestInit["headers"];
	method?: RequestInit["method"];
	response?: MockResponse;
	throw?: Error;
};

/**
 * @description The response for a mocked request.
 * Partial implementation of Response with the addition of "data" property which value will be returned from the mock.
 */
export interface MockResponse {
	// biome-ignore lint/suspicious/noExplicitAny: TODO
	data?: any;
	status?: number;
	headers?: RequestInit["headers"];
}

import type { Mock } from "bun:test";

/**
 * @description The unified payload of a matched request containing both it's settings and the mock interceptor
 */
export interface MockPayload {
	options: MockOptions;
	// biome-ignore lint/suspicious/noExplicitAny: TODO
	interceptor: Mock<(...args: any[]) => any> & { called: number };
}
