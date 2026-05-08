
# RiskScore


## Properties

Name | Type
------------ | -------------
`id` | string
`creatorId` | string
`windowDays` | number
`score` | number
`tier` | string
`featureSnapshot` | [RiskFeatureSnapshot](RiskFeatureSnapshot.md)
`reasons` | [Array&lt;RiskReason&gt;](RiskReason.md)
`actions` | [Array&lt;RiskAction&gt;](RiskAction.md)
`model` | string
`computedAt` | Date

## Example

```typescript
import type { RiskScore } from ''

// TODO: Update the object below with actual values
const example = {
  "id": null,
  "creatorId": null,
  "windowDays": null,
  "score": null,
  "tier": null,
  "featureSnapshot": null,
  "reasons": null,
  "actions": null,
  "model": null,
  "computedAt": null,
} satisfies RiskScore

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as RiskScore
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


