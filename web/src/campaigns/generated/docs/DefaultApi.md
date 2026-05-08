# DefaultApi

All URIs are relative to *http://localhost*

| Method | HTTP request | Description |
|------------- | ------------- | -------------|
| [**createCampaign**](DefaultApi.md#createcampaignoperation) | **POST** /campaigns | Create a campaign with a brief |
| [**getCampaign**](DefaultApi.md#getcampaign) | **GET** /campaigns/{campaignId} | Get campaign detail |
| [**listCampaigns**](DefaultApi.md#listcampaigns) | **GET** /campaigns | List campaigns in the current org |
| [**matchCampaign**](DefaultApi.md#matchcampaignoperation) | **POST** /campaigns/{campaignId}/match | Run AI matching for this campaign brief |



## createCampaign

> Campaign createCampaign(createCampaignRequest)

Create a campaign with a brief

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { CreateCampaignOperationRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: bearerAuth
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new DefaultApi(config);

  const body = {
    // CreateCampaignRequest
    createCampaignRequest: ...,
  } satisfies CreateCampaignOperationRequest;

  try {
    const data = await api.createCampaign(body);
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
| **createCampaignRequest** | [CreateCampaignRequest](CreateCampaignRequest.md) |  | |

### Return type

[**Campaign**](Campaign.md)

### Authorization

[bearerAuth](../README.md#bearerAuth)

### HTTP request headers

- **Content-Type**: `application/json`
- **Accept**: `application/json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **201** | Created |  -  |
| **422** | Validation error |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## getCampaign

> Campaign getCampaign(campaignId)

Get campaign detail

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { GetCampaignRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: bearerAuth
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new DefaultApi(config);

  const body = {
    // string
    campaignId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
  } satisfies GetCampaignRequest;

  try {
    const data = await api.getCampaign(body);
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
| **campaignId** | `string` |  | [Defaults to `undefined`] |

### Return type

[**Campaign**](Campaign.md)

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


## listCampaigns

> Array&lt;Campaign&gt; listCampaigns(brandId)

List campaigns in the current org

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { ListCampaignsRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: bearerAuth
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new DefaultApi(config);

  const body = {
    // string (optional)
    brandId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
  } satisfies ListCampaignsRequest;

  try {
    const data = await api.listCampaigns(body);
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
| **brandId** | `string` |  | [Optional] [Defaults to `undefined`] |

### Return type

[**Array&lt;Campaign&gt;**](Campaign.md)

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


## matchCampaign

> MatchResult matchCampaign(campaignId, matchCampaignRequest)

Run AI matching for this campaign brief

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { MatchCampaignOperationRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: bearerAuth
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new DefaultApi(config);

  const body = {
    // string
    campaignId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
    // MatchCampaignRequest (optional)
    matchCampaignRequest: ...,
  } satisfies MatchCampaignOperationRequest;

  try {
    const data = await api.matchCampaign(body);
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
| **campaignId** | `string` |  | [Defaults to `undefined`] |
| **matchCampaignRequest** | [MatchCampaignRequest](MatchCampaignRequest.md) |  | [Optional] |

### Return type

[**MatchResult**](MatchResult.md)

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

