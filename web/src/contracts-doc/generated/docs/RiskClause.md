
# RiskClause


## Properties

Name | Type
------------ | -------------
`id` | string
`category` | string
`riskLevel` | string
`snippet` | string
`page` | number
`bbox` | Array&lt;number&gt;
`explanation` | string
`suggestion` | string

## Example

```typescript
import type { RiskClause } from ''

// TODO: Update the object below with actual values
const example = {
  "id": null,
  "category": null,
  "riskLevel": null,
  "snippet": null,
  "page": null,
  "bbox": null,
  "explanation": null,
  "suggestion": null,
} satisfies RiskClause

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as RiskClause
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


