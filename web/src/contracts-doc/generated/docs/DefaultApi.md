# DefaultApi

All URIs are relative to *http://localhost*

| Method | HTTP request | Description |
|------------- | ------------- | -------------|
| [**createContractDoc**](DefaultApi.md#createcontractdocoperation) | **POST** /contract-docs | Register a contract doc after the file has been uploaded via files-pack presign |
| [**getContractDoc**](DefaultApi.md#getcontractdoc) | **GET** /contract-docs/{docId} | Get contract doc + latest scan |
| [**listContractDocs**](DefaultApi.md#listcontractdocs) | **GET** /contract-docs | List contract docs in the current org |
| [**scanContractDoc**](DefaultApi.md#scancontractdoc) | **POST** /contract-docs/{docId}/scan | Run AI risk scan on this contract |



## createContractDoc

> ContractDoc createContractDoc(createContractDocRequest)

Register a contract doc after the file has been uploaded via files-pack presign

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { CreateContractDocOperationRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: bearerAuth
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new DefaultApi(config);

  const body = {
    // CreateContractDocRequest
    createContractDocRequest: ...,
  } satisfies CreateContractDocOperationRequest;

  try {
    const data = await api.createContractDoc(body);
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
| **createContractDocRequest** | [CreateContractDocRequest](CreateContractDocRequest.md) |  | |

### Return type

[**ContractDoc**](ContractDoc.md)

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


## getContractDoc

> GetContractDoc200Response getContractDoc(docId)

Get contract doc + latest scan

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { GetContractDocRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: bearerAuth
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new DefaultApi(config);

  const body = {
    // string
    docId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
  } satisfies GetContractDocRequest;

  try {
    const data = await api.getContractDoc(body);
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
| **docId** | `string` |  | [Defaults to `undefined`] |

### Return type

[**GetContractDoc200Response**](GetContractDoc200Response.md)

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


## listContractDocs

> Array&lt;ContractDoc&gt; listContractDocs(creatorId, status)

List contract docs in the current org

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { ListContractDocsRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: bearerAuth
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new DefaultApi(config);

  const body = {
    // string (optional)
    creatorId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
    // 'uploaded' | 'scanning' | 'scanned' | 'failed' (optional)
    status: status_example,
  } satisfies ListContractDocsRequest;

  try {
    const data = await api.listContractDocs(body);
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
| **creatorId** | `string` |  | [Optional] [Defaults to `undefined`] |
| **status** | `uploaded`, `scanning`, `scanned`, `failed` |  | [Optional] [Defaults to `undefined`] [Enum: uploaded, scanning, scanned, failed] |

### Return type

[**Array&lt;ContractDoc&gt;**](ContractDoc.md)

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


## scanContractDoc

> ScanResult scanContractDoc(docId)

Run AI risk scan on this contract

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { ScanContractDocRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: bearerAuth
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new DefaultApi(config);

  const body = {
    // string
    docId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
  } satisfies ScanContractDocRequest;

  try {
    const data = await api.scanContractDoc(body);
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
| **docId** | `string` |  | [Defaults to `undefined`] |

### Return type

[**ScanResult**](ScanResult.md)

### Authorization

[bearerAuth](../README.md#bearerAuth)

### HTTP request headers

- **Content-Type**: Not defined
- **Accept**: `application/json`, `text/event-stream`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | OK |  -  |
| **404** | Not found |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)

