# DefaultApi

All URIs are relative to *http://localhost*

| Method | HTTP request | Description |
|------------- | ------------- | -------------|
| [**createBrand**](DefaultApi.md#createbrandoperation) | **POST** /brands | Create a brand |
| [**getBrand**](DefaultApi.md#getbrand) | **GET** /brands/{brandId} | Get brand detail |
| [**listBrands**](DefaultApi.md#listbrands) | **GET** /brands | List brands in the current org |
| [**updateBrand**](DefaultApi.md#updatebrandoperation) | **PATCH** /brands/{brandId} | Update brand |



## createBrand

> Brand createBrand(createBrandRequest)

Create a brand

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { CreateBrandOperationRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: bearerAuth
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new DefaultApi(config);

  const body = {
    // CreateBrandRequest
    createBrandRequest: ...,
  } satisfies CreateBrandOperationRequest;

  try {
    const data = await api.createBrand(body);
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
| **createBrandRequest** | [CreateBrandRequest](CreateBrandRequest.md) |  | |

### Return type

[**Brand**](Brand.md)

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


## getBrand

> Brand getBrand(brandId)

Get brand detail

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { GetBrandRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: bearerAuth
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new DefaultApi(config);

  const body = {
    // string
    brandId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
  } satisfies GetBrandRequest;

  try {
    const data = await api.getBrand(body);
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
| **brandId** | `string` |  | [Defaults to `undefined`] |

### Return type

[**Brand**](Brand.md)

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


## listBrands

> Array&lt;Brand&gt; listBrands()

List brands in the current org

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { ListBrandsRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: bearerAuth
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new DefaultApi(config);

  try {
    const data = await api.listBrands();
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

[**Array&lt;Brand&gt;**](Brand.md)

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


## updateBrand

> Brand updateBrand(brandId, updateBrandRequest)

Update brand

### Example

```ts
import {
  Configuration,
  DefaultApi,
} from '';
import type { UpdateBrandOperationRequest } from '';

async function example() {
  console.log("🚀 Testing  SDK...");
  const config = new Configuration({ 
    // Configure HTTP bearer authorization: bearerAuth
    accessToken: "YOUR BEARER TOKEN",
  });
  const api = new DefaultApi(config);

  const body = {
    // string
    brandId: 38400000-8cf0-11bd-b23e-10b96e4ef00d,
    // UpdateBrandRequest
    updateBrandRequest: ...,
  } satisfies UpdateBrandOperationRequest;

  try {
    const data = await api.updateBrand(body);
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
| **brandId** | `string` |  | [Defaults to `undefined`] |
| **updateBrandRequest** | [UpdateBrandRequest](UpdateBrandRequest.md) |  | |

### Return type

[**Brand**](Brand.md)

### Authorization

[bearerAuth](../README.md#bearerAuth)

### HTTP request headers

- **Content-Type**: `application/json`
- **Accept**: `application/json`


### HTTP response details
| Status code | Description | Response headers |
|-------------|-------------|------------------|
| **200** | OK |  -  |

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)

