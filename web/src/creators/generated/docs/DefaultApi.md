# DefaultApi

All URIs are relative to *http://localhost*

| Method | HTTP request | Description |
|------------- | ------------- | -------------|
| [**addCreatorMetrics**](DefaultApi.md#addcreatormetrics) | **POST** /creators/{creatorId}/metrics | Append daily metrics snapshot |
| [**createCreator**](DefaultApi.md#createcreatoroperation) | **POST** /creators | Create a creator record |
| [**getCreator**](DefaultApi.md#getcreator) | **GET** /creators/{creatorId} | Get creator detail |
| [**listCreatorMetrics**](DefaultApi.md#listcreatormetrics) | **GET** /creators/{creatorId}/metrics | List daily metrics for a creator |
| [**listCreators**](DefaultApi.md#listcreators) | **GET** /creators | List creators in the current org |
| [**updateCreator**](DefaultApi.md#updatecreatoroperation) | **PATCH** /creators/{creatorId} | Update creator |



## addCreatorMetrics

> addCreatorMetrics(creatorId, creatorMetrics)

Append daily metrics snapshot

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { AddCreatorMetricsRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: bearerAuth
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new DefaultApi(config);

  const body = {
    // string
    creatorId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
    // CreatorMetrics
    creatorMetrics: ...,
  } satisfies AddCreatorMetricsRequest;

  try {
    const data = await api.addCreatorMetrics(body);
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}

// Run the test
example().catch(console.error);
```

### Parameters


| Name | Type | Description  | Notes |
|------------- | ------------- | ------------- | -------------|
| **creatorId** | `string` |  | [Defaults to `undefined`] |
| **creatorMetrics** | [CreatorMetrics](CreatorMetrics.md) |  | |

### Return type

`void` (Empty response body)

### Authorization

[bearerAuth](../README.md#bearerAuth)

### HTTP request headers

- **Content-Type**: `application/json`
- **Accept**: Not defined


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **201** | Created |  -  |
| **404** | Creator not found |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## createCreator

> Creator createCreator(createCreatorRequest)

Create a creator record

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { CreateCreatorOperationRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: bearerAuth
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new DefaultApi(config);

  const body = {
    // CreateCreatorRequest
    createCreatorRequest: ...,
  } satisfies CreateCreatorOperationRequest;

  try {
    const data = await api.createCreator(body);
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}

// Run the test
example().catch(console.error);
```

### Parameters


| Name | Type | Description  | Notes |
|------------- | ------------- | ------------- | -------------|
| **createCreatorRequest** | [CreateCreatorRequest](CreateCreatorRequest.md) |  | |

### Return type

[**Creator**](Creator.md)

### Authorization

[bearerAuth](../README.md#bearerAuth)

### HTTP request headers

- **Content-Type**: `application/json`
- **Accept**: `application/json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **201** | Created |  -  |
| **409** | Creator with same douyin_uid already exists in org |  -  |
| **422** | Validation error |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## getCreator

> Creator getCreator(creatorId)

Get creator detail

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { GetCreatorRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: bearerAuth
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new DefaultApi(config);

  const body = {
    // string
    creatorId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
  } satisfies GetCreatorRequest;

  try {
    const data = await api.getCreator(body);
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}

// Run the test
example().catch(console.error);
```

### Parameters


| Name | Type | Description  | Notes |
|------------- | ------------- | ------------- | -------------|
| **creatorId** | `string` |  | [Defaults to `undefined`] |

### Return type

[**Creator**](Creator.md)

### Authorization

[bearerAuth](../README.md#bearerAuth)

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: `application/json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | OK |  -  |
| **404** | Not found |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## listCreatorMetrics

> Array&lt;CreatorMetrics&gt; listCreatorMetrics(creatorId, from, to)

List daily metrics for a creator

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { ListCreatorMetricsRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: bearerAuth
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new DefaultApi(config);

  const body = {
    // string
    creatorId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
    // Date (optional)
    from: 2013-10-20,
    // Date (optional)
    to: 2013-10-20,
  } satisfies ListCreatorMetricsRequest;

  try {
    const data = await api.listCreatorMetrics(body);
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}

// Run the test
example().catch(console.error);
```

### Parameters


| Name | Type | Description  | Notes |
|------------- | ------------- | ------------- | -------------|
| **creatorId** | `string` |  | [Defaults to `undefined`] |
| **from** | `Date` |  | [Optional] [Defaults to `undefined`] |
| **to** | `Date` |  | [Optional] [Defaults to `undefined`] |

### Return type

[**Array&lt;CreatorMetrics&gt;**](CreatorMetrics.md)

### Authorization

[bearerAuth](../README.md#bearerAuth)

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: `application/json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | OK |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## listCreators

> CreatorList listCreators(tier, limit, cursor)

List creators in the current org

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { ListCreatorsRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: bearerAuth
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new DefaultApi(config);

  const body = {
    // 'green' | 'yellow' | 'red' (optional)
    tier: tier_example,
    // number (optional)
    limit: 56,
    // string (optional)
    cursor: cursor_example,
  } satisfies ListCreatorsRequest;

  try {
    const data = await api.listCreators(body);
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}

// Run the test
example().catch(console.error);
```

### Parameters


| Name | Type | Description  | Notes |
|------------- | ------------- | ------------- | -------------|
| **tier** | `green`, `yellow`, `red` |  | [Optional] [Defaults to `undefined`] [Enum: green, yellow, red] |
| **limit** | `number` |  | [Optional] [Defaults to `50`] |
| **cursor** | `string` |  | [Optional] [Defaults to `undefined`] |

### Return type

[**CreatorList**](CreatorList.md)

### Authorization

[bearerAuth](../README.md#bearerAuth)

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: `application/json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | OK |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## updateCreator

> Creator updateCreator(creatorId, updateCreatorRequest)

Update creator

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { UpdateCreatorOperationRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: bearerAuth
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new DefaultApi(config);

  const body = {
    // string
    creatorId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
    // UpdateCreatorRequest
    updateCreatorRequest: ...,
  } satisfies UpdateCreatorOperationRequest;

  try {
    const data = await api.updateCreator(body);
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}

// Run the test
example().catch(console.error);
```

### Parameters


| Name | Type | Description  | Notes |
|------------- | ------------- | ------------- | -------------|
| **creatorId** | `string` |  | [Defaults to `undefined`] |
| **updateCreatorRequest** | [UpdateCreatorRequest](UpdateCreatorRequest.md) |  | |

### Return type

[**Creator**](Creator.md)

### Authorization

[bearerAuth](../README.md#bearerAuth)

### HTTP request headers

- **Content-Type**: `application/json`
- **Accept**: `application/json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | OK |  -  |
| **404** | Not found |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)

