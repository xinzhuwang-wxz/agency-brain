
# Campaign


## Properties

Name | Type
------------ | -------------
`id` | string
`orgId` | string
`brandId` | string
`title` | string
`briefText` | string
`extracted` | [BriefExtraction](BriefExtraction.md)
`status` | string
`createdAt` | Date
`updatedAt` | Date

## Example

```typescript
import type { Campaign } from ''

// TODO: Update the object below with actual values
const example = {
  "id": null,
  "orgId": null,
  "brandId": null,
  "title": null,
  "briefText": null,
  "extracted": null,
  "status": null,
  "createdAt": null,
  "updatedAt": null,
} satisfies Campaign

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as Campaign
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


