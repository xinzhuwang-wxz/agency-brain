# DefaultApi

All URIs are relative to *http://localhost*

| Method | HTTP request | Description |
|------------- | ------------- | -------------|
| [**liveness**](DefaultApi.md#liveness) | **GET** /healthz | Liveness probe |
| [**metrics**](DefaultApi.md#metrics) | **GET** /metrics | Prometheus metrics scrape endpoint |
| [**readiness**](DefaultApi.md#readiness) | **GET** /readyz | Readiness probe |



## liveness

> Liveness200Response liveness()

Liveness probe

Returns 200 if the process is up. Does NOT check downstream dependencies. A healthy /healthz with a failing /readyz means the process is alive but not ready to serve traffic (e.g. DB connection pool exhausted). 

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { LivenessRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const api = new DefaultApi();

  try {
    const data = await api.liveness();
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}

// Run the test
example().catch(console.error);
```

### Parameters

This endpoint does not need any parameter.

### Return type

[**Liveness200Response**](Liveness200Response.md)

### Authorization

No authorization required

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: `application/json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | Process is live |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## metrics

> string metrics()

Prometheus metrics scrape endpoint

Returns Prometheus exposition format text. Protect via network-level ACL — this endpoint is NOT behind application auth. 

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { MetricsRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const api = new DefaultApi();

  try {
    const data = await api.metrics();
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}

// Run the test
example().catch(console.error);
```

### Parameters

This endpoint does not need any parameter.

### Return type

**string**

### Authorization

No authorization required

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: `text/plain`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | Prometheus exposition |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## readiness

> ReadinessReport readiness()

Readiness probe

Returns 200 only when the service is ready to serve traffic — DB, cache, and any required downstream dependencies are reachable. Returns 503 with a JSON body listing failing checks otherwise. 

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { ReadinessRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const api = new DefaultApi();

  try {
    const data = await api.readiness();
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}

// Run the test
example().catch(console.error);
```

### Parameters

This endpoint does not need any parameter.

### Return type

[**ReadinessReport**](ReadinessReport.md)

### Authorization

No authorization required

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: `application/json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | Ready |  -  |
| **503** | Not ready |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)

