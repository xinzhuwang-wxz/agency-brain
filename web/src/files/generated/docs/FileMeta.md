
# FileMeta


## Properties

Name | Type
------------ | -------------
`id` | string
`filename` | string
`contentType` | string
`sizeBytes` | number
`status` | string
`createdAt` | Date

## Example

```typescript
import type { FileMeta } from ''

// TODO: Update the object below with actual values
const example = {
  "id": null,
  "filename": null,
  "contentType": null,
  "sizeBytes": null,
  "status": null,
  "createdAt": null,
} satisfies FileMeta

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as FileMeta
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


