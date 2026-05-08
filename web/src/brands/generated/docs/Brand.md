
# Brand


## Properties

Name | Type
------------ | -------------
`id` | string
`orgId` | string
`name` | string
`industry` | string
`targetAudience` | string
`budgetBand` | string
`notes` | string
`createdAt` | Date
`updatedAt` | Date

## Example

```typescript
import type { Brand } from ''

// TODO: Update the object below with actual values
const example = {
  "id": null,
  "orgId": null,
  "name": null,
  "industry": null,
  "targetAudience": null,
  "budgetBand": null,
  "notes": null,
  "createdAt": null,
  "updatedAt": null,
} satisfies Brand

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as Brand
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


