
# GetContractDoc200Response


## Properties

Name | Type
------------ | -------------
`id` | string
`orgId` | string
`creatorId` | string
`brandId` | string
`fileId` | string
`title` | string
`pageCount` | number
`status` | string
`createdAt` | Date
`scannedAt` | Date
`scan` | [ScanResult](ScanResult.md)

## Example

```typescript
import type { GetContractDoc200Response } from ''

// TODO: Update the object below with actual values
const example = {
  "id": null,
  "orgId": null,
  "creatorId": null,
  "brandId": null,
  "fileId": null,
  "title": null,
  "pageCount": null,
  "status": null,
  "createdAt": null,
  "scannedAt": null,
  "scan": null,
} satisfies GetContractDoc200Response

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as GetContractDoc200Response
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


