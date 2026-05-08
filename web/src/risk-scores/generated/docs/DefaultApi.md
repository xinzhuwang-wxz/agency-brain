# DefaultApi

All URIs are relative to *http://localhost*

| Method | HTTP request | Description |
|------------- | ------------- | -------------|
| [**computeRiskScore**](DefaultApi.md#computeriskscoreoperation) | **POST** /creators/{creatorId}/risk-score | Compute (or recompute) risk score |
| [**getRiskScore**](DefaultApi.md#getriskscore) | **GET** /creators/{creatorId}/risk-score | Get latest risk score |
| [**listRiskScoreHistory**](DefaultApi.md#listriskscorehistory) | **GET** /creators/{creatorId}/risk-score/history | List historical risk scores |
| [**riskLeaderboard**](DefaultApi.md#riskleaderboard) | **GET** /risk-scores/leaderboard | Org-wide red/yellow/green leaderboard for the dashboard |



## computeRiskScore

> RiskScore computeRiskScore(creatorId, computeRiskScoreRequest)

Compute (or recompute) risk score

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { ComputeRiskScoreOperationRequest } from '';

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
    // ComputeRiskScoreRequest (optional)
    computeRiskScoreRequest: ...,
  } satisfies ComputeRiskScoreOperationRequest;

  try {
    const data = await api.computeRiskScore(body);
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
| **computeRiskScoreRequest** | [ComputeRiskScoreRequest](ComputeRiskScoreRequest.md) |  | [Optional] |

### Return type

[**RiskScore**](RiskScore.md)

### Authorization

[bearerAuth](../README.md#bearerAuth)

### HTTP request headers

- **Content-Type**: `application/json`
- **Accept**: `application/json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | OK |  -  |
| **404** | Creator not found |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## getRiskScore

> RiskScore getRiskScore(creatorId)

Get latest risk score

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { GetRiskScoreRequest } from '';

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
  } satisfies GetRiskScoreRequest;

  try {
    const data = await api.getRiskScore(body);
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

[**RiskScore**](RiskScore.md)

### Authorization

[bearerAuth](../README.md#bearerAuth)

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: `application/json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | OK |  -  |
| **404** | Creator not found or no score computed yet |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


## listRiskScoreHistory

> Array&lt;RiskScore&gt; listRiskScoreHistory(creatorId, limit)

List historical risk scores

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { ListRiskScoreHistoryRequest } from '';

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
    // number (optional)
    limit: 56,
  } satisfies ListRiskScoreHistoryRequest;

  try {
    const data = await api.listRiskScoreHistory(body);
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
| **limit** | `number` |  | [Optional] [Defaults to `30`] |

### Return type

[**Array&lt;RiskScore&gt;**](RiskScore.md)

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


## riskLeaderboard

> Array&lt;RiskScoreLeaderboardItem&gt; riskLeaderboard(tier, limit)

Org-wide red/yellow/green leaderboard for the dashboard

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { RiskLeaderboardRequest } from '';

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
  } satisfies RiskLeaderboardRequest;

  try {
    const data = await api.riskLeaderboard(body);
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
| **limit** | `number` |  | [Optional] [Defaults to `20`] |

### Return type

[**Array&lt;RiskScoreLeaderboardItem&gt;**](RiskScoreLeaderboardItem.md)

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

