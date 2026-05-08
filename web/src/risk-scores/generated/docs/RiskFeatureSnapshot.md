
# RiskFeatureSnapshot

Numeric features fed into the score. Surfaced in UI for explainability.

## Properties

Name | Type
------------ | -------------
`engagementTrendPct` | number
`followersTrendPct` | number
`adDensity` | number
`topicDrift` | number
`postFrequency` | number

## Example

```typescript
import type { RiskFeatureSnapshot } from ''

// TODO: Update the object below with actual values
const example = {
  "engagementTrendPct": null,
  "followersTrendPct": null,
  "adDensity": null,
  "topicDrift": null,
  "postFrequency": null,
} satisfies RiskFeatureSnapshot

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as RiskFeatureSnapshot
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


